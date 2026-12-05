#!/usr/bin/env python3
"""KCD İçtihat hizmeti: Türk mahkeme kararları (mrfg/turkish-court-decisions, CC0) üzerinde yerel tam metin arama.

Tek dosya. Gerekli: Python 3.9+ ve `pip install pyarrow tantivy`. Veri kaynak kaynak indirilir (yargitay, danistay, emsal,
aym_norm, aym_bb); her kaynak kendi dosyasıdır, silmek o kaynağı kaldırır. Aramada Türkçe harfler düzleştirilir
(ı/İ/ş/ğ/ü/ö/ç), kelimeler ek alır (kira* → kira, kirası, kiralayan), "tırnaklı" ifade tam eşleşir.
Hiçbir şeyi dışarıya göndermez; yalnız indirirken huggingface.co'ya gider. Ayrıntı: README.md
"""
import argparse, hashlib, hmac, json, os, re, secrets, shutil, sqlite3, subprocess, sys, threading, time, urllib.request, zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

VERI = "mrfg/turkish-court-decisions"
API = os.environ.get("KCD_ICTIHAT_API", f"https://huggingface.co/api/datasets/{VERI}/tree/main?recursive=true")
TABAN = os.environ.get("KCD_ICTIHAT_TABAN", f"https://huggingface.co/datasets/{VERI}/resolve/main/")
KLASOR = os.environ.get("KCD_ICTIHAT_KLASOR", os.path.join(os.path.dirname(os.path.abspath(__file__)), "ictihat_veri"))

# Kaynaklar: karar sayısı ve yaklaşık indirme boyutu (veri setinin README'sinden). Uygulama bunu "ne indirilsin" listesinde gösterir.
KAYNAKLAR = {
    "yargitay": {"ad": "Yargıtay", "karar": 9820145, "indirme_mb": 3300, "yil": "1997–2026"},
    "danistay": {"ad": "Danıştay", "karar": 386608, "indirme_mb": 373, "yil": "1965–2026"},
    "emsal": {"ad": "UYAP Emsal (yerel / istinaf)", "karar": 815702, "indirme_mb": 1750, "yil": "2017–2026"},
    "aym_norm": {"ad": "Anayasa Mahkemesi · norm denetimi", "karar": 5563, "indirme_mb": 27, "yil": "1962–2026"},
    "aym_bb": {"ad": "Anayasa Mahkemesi · bireysel başvuru", "karar": 17067, "indirme_mb": 77, "yil": "2012–2026"},
    "ofis": {"ad": "Ofis kararları", "karar": 0, "indirme_mb": 0, "yil": ""},  # avukatların uygulamadan eklediği kararlar; indirilmez
}

_TR = str.maketrans("ıİşŞğĞüÜöÖçÇâÂîÎûÛ", "iIsSgGuUoOcCaAiIuU")


def katla(s):
    """Türkçe harfleri düzleştirir ve küçültür; uzunluk değişmez (parçacık konumları metinle hizalı kalır)."""
    return (s or "").translate(_TR).lower()


def paket_yolu(kaynak):
    return os.path.join(KLASOR, "paket", f"{kaynak}.db")


def paketler():
    return [k for k in KAYNAKLAR if os.path.exists(paket_yolu(k)) and _hazir(k)]


def _meta(d, k):
    r = d.execute("SELECT v FROM meta WHERE k=?", (k,)).fetchone()
    return r[0] if r else None


def _hazir(kaynak):
    """SQLite paketi tamamlanmış mı? Tantivy ile kurulan bir paket, dizini de bitmeden hazır sayılmaz."""
    try:
        d = sqlite3.connect(paket_yolu(kaynak))
        try:
            if _meta(d, "tamam") is None:
                return False
            return _meta(d, "motor") != "tantivy" or bool(_tv_durum(kaynak).get("tamam"))
        finally:
            d.close()
    except sqlite3.Error:
        return False


def _ac(kaynak):
    os.makedirs(os.path.dirname(paket_yolu(kaynak)), exist_ok=True)
    d = sqlite3.connect(paket_yolu(kaynak), check_same_thread=False)
    d.executescript(
        """CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
        CREATE TABLE IF NOT EXISTS belge(id INTEGER PRIMARY KEY, kimlik TEXT UNIQUE, mahkeme TEXT, mahkeme_k TEXT, esas TEXT, karar TEXT, tarih TEXT, yil INT);
        CREATE TABLE IF NOT EXISTS metin(id INTEGER PRIMARY KEY, z BLOB);"""
    )
    return d


def _fts_var(d):
    return d.execute("SELECT 1 FROM sqlite_master WHERE name='ara'").fetchone() is not None


def _paket_motoru(d, kaynak):
    """Yazılan paketin arama motoru. Boş pakette MOTOR ayarı; eski (FTS5) pakette, tantivy dizini yoksa FTS5 sürer."""
    m = _meta(d, "motor")
    if m:
        return m
    if _tv() is None:
        m = "fts5"
    elif _fts_var(d) and not os.path.isdir(_tv_yol(kaynak)):
        m = "fts5" if d.execute("SELECT 1 FROM belge LIMIT 1").fetchone() else MOTOR
    else:
        m = MOTOR
    if m == "fts5" and not _fts_var(d):
        d.execute("CREATE VIRTUAL TABLE ara USING fts5(metin, content='', tokenize='unicode61 remove_diacritics 0')")
    d.execute("INSERT OR REPLACE INTO meta VALUES('motor', ?)", (m,))
    d.commit()
    return m


def _dosya_ozeti(yol):
    """İçeriğin SHA-256'sı (ilk 16 hane); dosya okunamıyorsa boş: işlenmiş işareti yoldan ve içerikten kurulur (R-8)."""
    h = hashlib.sha256()
    try:
        with open(yol, "rb") as f:
            for parca in iter(lambda: f.read(1 << 20), b""):
                h.update(parca)
    except OSError:
        return ""
    return h.hexdigest()[:16]


def parquet_isle(kaynak, yol, ilerle=None):
    """Bir parquet dosyasını paketin içine alır: künye + sıkıştırılmış metin (FTS5 paketinde arama dizini de). Aynı dosya (aynı yol,
    aynı içerik) iki kez işlenmez; aynı dış kimlik iki kez girmez. Tantivy dizini ayrıca `dizini_surdur` ile (SQLite'a işlenmiş
    satırlardan) kurulur. Dönen sayı yalnız gerçekten eklenen kararlardır."""
    import pyarrow.parquet as pq

    d = _ac(kaynak)
    isaret = f"dosya:{os.path.normpath(yol)}:{_dosya_ozeti(yol)}"
    if d.execute("SELECT 1 FROM meta WHERE k=?", (isaret,)).fetchone():
        d.close()
        return 0
    d.execute("PRAGMA journal_mode=WAL")
    fts = _paket_motoru(d, kaynak) == "fts5"
    n = 0
    pf = pq.ParquetFile(yol)
    sutunlar = ["id", "court", "esas_no", "karar_no", "karar_tarihi", "year", "text"]
    for g in range(pf.num_row_groups):
        tab = pf.read_row_group(g, columns=sutunlar).to_pydict()
        for i in range(len(tab["id"])):
            # R-8: the external id is resolved FIRST; a decision that is already in the pack is skipped whole (no text, no index entry, not counted)
            if d.execute("SELECT 1 FROM belge WHERE kimlik=?", (tab["id"][i],)).fetchone():
                continue
            metin = tab["text"][i] or ""
            mahkeme = tab["court"][i] if tab["court"][i] not in (None, "None") else ""
            imle = d.execute("INSERT INTO belge(kimlik,mahkeme,mahkeme_k,esas,karar,tarih,yil) VALUES(?,?,?,?,?,?,?)", (tab["id"][i], mahkeme, katla(mahkeme), tab["esas_no"][i], tab["karar_no"][i], tab["karar_tarihi"][i], tab["year"][i]))
            rid = imle.lastrowid  # text and index take the NEW row's id
            d.execute("INSERT OR REPLACE INTO metin VALUES(?,?)", (rid, zlib.compress(metin.encode("utf-8"), 6)))
            if fts:
                d.execute("INSERT INTO ara(rowid, metin) VALUES(?,?)", (rid, katla(metin)))
            n += 1
        d.commit()
        if ilerle:
            ilerle(g + 1, pf.num_row_groups)
    d.execute("INSERT OR REPLACE INTO meta VALUES(?,?)", (isaret, str(n)))
    d.commit()
    d.close()
    return n


def paketi_tamamla(kaynak):
    d = _ac(kaynak)
    if _paket_motoru(d, kaynak) == "tantivy":
        d.close()
        dizini_surdur(kaynak, tamamla=True)  # dizin bitmeden paket "tamam" sayılmaz
        d = _ac(kaynak)
    else:
        d.execute("INSERT INTO ara(ara) VALUES('optimize')")
    d.execute("INSERT OR REPLACE INTO meta VALUES('tamam', ?)", (time.strftime("%Y-%m-%d %H:%M:%S"),))
    d.commit()
    d.close()


# ---------- arama ----------
def kok(w):
    """Türkçe ekleri için kaba kök: uzun kelimenin son 3 harfi atılır (bedelinin → bedel*, tespiti → tesp*). Kısa kelime olduğu gibi kalır."""
    return w[: max(4, len(w) - 3)] if len(w) >= 6 else w


_YUMUSAK = str.maketrans("dbg", "tpk")  # senet / senedi, kitap / kitabı: sondaki yumuşama fark sayılmaz


def _kelime_yakinligi(aranan, gecen):
    """Kaba kök başka kelimeleri de bulur (davalı → dava…: dava, davacı). Metindeki kelime, aranan kelimenin kökten
    sonraki harflerinin ne kadarını taşıyor (0-1)."""
    n = bas = len(kok(aranan))
    if bas >= len(aranan):
        return 1.0
    a, b = aranan.translate(_YUMUSAK), gecen.translate(_YUMUSAK)
    while n < min(len(a), len(b)) and a[n] == b[n]:
        n += 1
    return (n - bas) / (len(a) - bas)


def _parcala(q):
    """Sorguyu parçalara ayırır: ("ifade", [kelime…]) tırnaklı, ("onek", kelime) ek alan (>=3 harf), ("tam", kelime) kısa kelime."""
    p = []
    for t in re.findall(r'"[^"]+"|\S+', q or ""):
        if t.startswith('"'):
            kelimeler = re.findall(r"\w+", katla(t))
            if kelimeler:
                p.append(("ifade", kelimeler))
            continue
        for w in re.findall(r"\w+", katla(t)):
            p.append(("onek", w) if len(w) >= 3 else ("tam", w))
    return p


def sorgu_kur(q, herhangi=False):
    """Kullanıcının yazdığını FTS sorgusuna çevirir: tırnaklı ifade tam, kelime eki alır (>=3 harf), kısa kelime tam.
    Tantivy motoru aynı parçalardan (`_parcala`) kendi sorgusunu kurar; bu yazı yanıttaki "sorgu" alanı olarak kalır."""
    parcalar = []
    for tur, v in _parcala(q):
        parcalar.append('"' + " ".join(v) + '"' if tur == "ifade" else f'"{kok(v)}"*' if tur == "onek" else f'"{v}"')
    return (" OR " if herhangi else " ").join(parcalar)


# gerekçenin başladığı yerler: "DEĞERLENDİRME:", "GEREKÇE" başlığı, "sonuç olarak"
_GEREKCE = re.compile(r"(?:degerlendirme|gerekce(?:ler)?)[ \t]*(?::|\r?\n)|sonuc olarak")


def _parca(metin, q, uzun=900):
    """Sonuçla birlikte gösterilen parça: aranan kelimelerin en çok toplandığı bölüm (gerekçeye yakınlık öne geçirir).
    Liste ilk iki satırı gösterdiği için parça, o bölümdeki ilk eşleşmenin az öncesinden başlar."""
    en = 0
    if len(metin) > uzun:
        k = katla(metin)
        kelimeler = list(dict.fromkeys(kok(w) for w in re.findall(r"\w{3,}", katla(re.sub(r'"', " ", q)))))
        if kelimeler:
            gerekceler = [m.start() for m in _GEREKCE.finditer(k)]
            en_puan, secilen = 0, None
            for bas in range(0, len(k) - uzun + uzun // 3, uzun // 3):
                bulunan = [i for i in (k.find(w, bas, bas + uzun) for w in kelimeler) if i >= 0]
                if not bulunan:
                    continue
                puan = 3 * len(bulunan) + (2 if any(bas - 400 <= g < bas + uzun for g in gerekceler) else 0)
                if puan > en_puan:
                    en_puan, secilen = puan, min(bulunan)
            if secilen is not None:
                en = max(0, secilen - 100)
    s = metin[en : en + uzun].replace("\n", " ").strip()
    return ("…" if en > 0 else "") + s + ("…" if en + uzun < len(metin) else "")


# ---------- tantivy motoru ----------
# Dizin: paket/<kaynak>.tantivy/. Alanlar: metin (katlanmış, dizinli, SAKLANMAZ; metnin kendisi SQLite'ta), kimlik (saklı),
# rid (SQLite satır numarası, hızlı alan; sonuçtan SQLite'a dönüş anahtarı), yil (tam sayı, hızlı alan), mahkeme_k (katlanmış ad).
# İlerleme dosyası ilerleme.json: {"son": işlenen son satır, "bekleyen": yazılmakta olan toplu işin son satırı, "tamam": bool}.
MOTOR = os.environ.get("KCD_ICTIHAT_MOTOR", "tantivy")  # yeni paketler için: "tantivy" | "fts5"
TV_YIGIN = int(os.environ.get("KCD_ICTIHAT_YIGIN", str(1_000_000_000)))  # yazıcı bellek bütçesi (bayt); 8 GB makinede 1 GB
TV_IPLIK = int(os.environ.get("KCD_ICTIHAT_IPLIK", "2"))
TV_PARTI = 100_000  # bu kadar kararda bir kaydedilir; yeniden başlatma bu noktadan sürer
_TV_KOK = re.compile(r"[^\W_]+")  # dizinleme ile aynı kelime tanımı (harf/rakam; alt çizgi ayraçtır, FTS5 unicode61 gibi)
TV_ONEK_PAY = 0.01  # bir ön ekin geçişlerinin bu payından azını taşıyan kelime biçimi puanlanmaz, yalnız eşleşir
TV_ONEK_SINIR = 3000  # bir ön ek bu kadar farklı kelimeye açılırsa kelime listesi yerine düzenli ifade kullanılır (eşleşme aynı, puan sabit)
_tv_mod = []
_OKUYUCU = {}
_okuyucu_kilit = threading.Lock()


def _tv():
    if not _tv_mod:
        try:
            import tantivy

            _tv_mod.append(tantivy)
        except ImportError:
            _tv_mod.append(None)
    return _tv_mod[0]


def _tv_yol(kaynak):
    return os.path.join(KLASOR, "paket", f"{kaynak}.tantivy")


def _tv_durum(kaynak):
    try:
        with open(os.path.join(_tv_yol(kaynak), "ilerleme.json"), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def _tv_durum_yaz(kaynak, **kw):
    yol = os.path.join(_tv_yol(kaynak), "ilerleme.json")
    st = _tv_durum(kaynak)
    st.update(kw)
    with open(yol + ".gecici", "w", encoding="utf-8") as f:
        json.dump(st, f)
        f.flush()
        os.fsync(f.fileno())
    os.replace(yol + ".gecici", yol)


def _tv_dizin(kaynak, yarat):
    """Dizini açar (yarat=True ise yoksa kurar) ve çözümleyiciyi (kelime = harf/rakam dizisi; metin zaten katlanmış) tanıtır."""
    tv = _tv()
    yol = _tv_yol(kaynak)
    if yarat:
        os.makedirs(yol, exist_ok=True)
        sb = tv.SchemaBuilder()
        sb.add_text_field("metin", tokenizer_name="kcd", index_option="position")
        sb.add_text_field("kimlik", stored=True, tokenizer_name="raw", index_option="basic")
        sb.add_integer_field("rid", fast=True)
        sb.add_integer_field("yil", indexed=True, fast=True)
        sb.add_text_field("mahkeme_k", tokenizer_name="raw", index_option="basic")
        ix = tv.Index(sb.build(), yol, reuse=True)
    else:
        ix = tv.Index.open(yol)
    ix.register_tokenizer("kcd", tv.TextAnalyzerBuilder(tv.Tokenizer.regex(_TV_KOK.pattern)).filter(tv.Filter.remove_long(100)).build())
    return ix


def _tv_var_mi(ix, rid):
    tv = _tv()
    ix.reload()
    s = ix.searcher()
    return bool(s.search(tv.Query.range_query(ix.schema, "rid", tv.FieldType.Integer, rid, rid), 1, count=False).hits)


def dizini_surdur(kaynak, rapor=None, tamamla=False, parti=None, yigin=None, iplik=None):
    """SQLite paketindeki satırları (belge+metin, satır numarası sırasıyla, akarak) tantivy dizinine işler; kaldığı satırdan sürer.
    Her `parti` kararda kaydeder (varsayılan 100.000) ve ilerleme dosyasını günceller. tamamla=True: bitince birleştirmeleri bekler
    ve dizini "tamam" işaretler (ancak o zaman aranır). rapor(işlenen, son_satır, toplam_satır) her kayıtta çağrılır."""
    tv = _tv()
    if tv is None:
        raise RuntimeError("tantivy kurulu değil: pip install tantivy")
    parti = parti or TV_PARTI
    ix = _tv_dizin(kaynak, True)
    st = _tv_durum(kaynak)
    son, bek = int(st.get("son", 0)), st.get("bekleyen")
    if bek and int(bek) > son and _tv_var_mi(ix, int(bek)):
        son = int(bek)  # kayıt yapılmış ama ilerleme dosyası yazılamadan durulmuş
        _tv_durum_yaz(kaynak, son=son, bekleyen=None)
    d = sqlite3.connect(f"file:{paket_yolu(kaynak)}?mode=ro", uri=True)
    n = 0
    try:
        ust = d.execute("SELECT COALESCE(MAX(id),0) FROM belge").fetchone()[0]
        if ust > son:
            w = ix.writer(heap_size=yigin or TV_YIGIN, num_threads=iplik or TV_IPLIK)
            try:
                bekleyen, sonki = 0, son
                for rid, kimlik, mk, yil, z in d.execute("SELECT b.id,b.kimlik,b.mahkeme_k,b.yil,m.z FROM belge b JOIN metin m ON m.id=b.id WHERE b.id>? ORDER BY b.id", (son,)):
                    kw = dict(kimlik=kimlik, rid=rid, mahkeme_k=mk or "", metin=katla(zlib.decompress(z).decode("utf-8")))
                    if yil is not None:
                        kw["yil"] = int(yil)
                    w.add_document(tv.Document(**kw))
                    n += 1
                    bekleyen += 1
                    sonki = rid
                    if bekleyen >= parti:
                        _tv_durum_yaz(kaynak, son=son, bekleyen=sonki)
                        w.commit()
                        son, bekleyen = sonki, 0
                        _tv_durum_yaz(kaynak, son=son, bekleyen=None)
                        if rapor:
                            rapor(n, son, ust)
                if bekleyen:
                    _tv_durum_yaz(kaynak, son=son, bekleyen=sonki)
                    w.commit()
                    son = sonki
                    _tv_durum_yaz(kaynak, son=son, bekleyen=None)
                    if rapor:
                        rapor(n, son, ust)
            except BaseException:
                w.rollback()
                raise
            if tamamla:
                w.wait_merging_threads()  # arka plandaki birleştirmeler bitsin
        if tamamla:
            _tv_durum_yaz(kaynak, son=son, bekleyen=None, tamam=time.strftime("%Y-%m-%d %H:%M:%S"))
    finally:
        d.close()
    return n


def motor_of(kaynak):
    """Bu kaynak hangi motorla aranır: tantivy dizini tamamsa tantivy, yoksa FTS5."""
    if _tv() is not None and _tv_durum(kaynak).get("tamam"):
        return "tantivy"
    return "fts5"


def _tv_okuyucu(kaynak):
    """Kaynak başına tek, süreç boyu açık okuyucu. Dizin değişince (meta.json) yeniden açılır."""
    yol = os.path.join(_tv_yol(kaynak), "meta.json")
    st = os.stat(yol)
    iz = (st.st_mtime_ns, st.st_size)
    with _okuyucu_kilit:
        o = _OKUYUCU.get(kaynak)
        if not o or o[0] != iz or o[3] != KLASOR:
            o = (iz, _tv_dizin(kaynak, False), {}, KLASOR)
            _OKUYUCU[kaynak] = o
        return o


def _tv_unut(kaynak):
    with _okuyucu_kilit:
        _OKUYUCU.pop(kaynak, None)


def _tv_onek(ix, ara_, onbellek, p):
    """Ön ek p ile başlayan kelimelerin sorgusu. Kelime sözlüğünden genişletilir (terms_with_prefix), böylece eşleşme tam ve
    sınırlıdır. Puan: FTS5 ön eki tek terim sayar; burada da yalnız ön ekin geçişlerinin en az %TV_ONEK_PAY'ını taşıyan biçimler
    (kira, kirası, kiracının…) BM25 ile puanlanır, seyrek biçimler (yazım hatası, nadir türev) yalnız eşleştirir: yoksa nadir bir
    biçim, idf'i yüzünden sıralamayı bozar. Ön ek TV_ONEK_SINIR'dan çok kelimeye açılırsa eşleşmeyi düzenli ifade belirler."""
    tv = _tv()
    Q, O = tv.Query, tv.Occur
    sema = ix.schema
    if p not in onbellek:
        if len(onbellek) > 2000:
            onbellek.clear()
        onbellek[p] = ara_.terms_with_prefix("metin", p, limit=TV_ONEK_SINIR)
    terimler = onbellek[p]
    if not terimler:
        return Q.empty_query()
    esik = TV_ONEK_PAY * sum(n for _t, n in terimler)
    puanli = [(O.Should, Q.term_query(sema, "metin", t)) for t, n in terimler if n >= esik]
    if len(terimler) >= TV_ONEK_SINIR:
        return Q.boolean_query([(O.Must, Q.regex_query(sema, "metin", p + ".*"))] + puanli)
    sade = [(O.Should, Q.const_score_query(Q.term_query(sema, "metin", t), 0.0)) for t, n in terimler if n < esik]
    return Q.boolean_query(puanli + sade)


def _tv_sorgu(ix, ara_, onbellek, q, herhangi, mahkeme, yil_bas, yil_son):
    """FTS5 sorgusunun tantivy karşılığı. Ek alan kelime = ön ekle başlayan kelimelerin BM25 toplamı; tırnaklı ifade = tam kelime
    dizisi (son kelime ek almaz); kısa kelime = tam kelime. Kelimeler VE ile, herhangi=1 ise VEYA ile bağlanır."""
    tv = _tv()
    sema = ix.schema
    Q, O = tv.Query, tv.Occur
    parcalar = []
    for tur, v in _parcala(q):
        if tur == "ifade":
            toks, onek = _TV_KOK.findall(" ".join(v)), False
        elif tur == "tam":
            toks, onek = _TV_KOK.findall(v), False
        else:
            toks, onek = _TV_KOK.findall(kok(v)), True
        if not toks:
            continue
        if len(toks) == 1:
            parcalar.append(_tv_onek(ix, ara_, onbellek, toks[0]) if onek else Q.term_query(sema, "metin", toks[0]))
        else:
            parcalar.append(Q.phrase_prefix_query(sema, "metin", toks) if onek else Q.phrase_query(sema, "metin", toks))
    if not parcalar:
        return None
    govde = Q.boolean_query([(O.Should if herhangi else O.Must, x) for x in parcalar])
    kos = [(O.Must, govde)]
    if mahkeme:
        kac = "".join("\\" + c if c in "\\.+*?()|[]{}^$#&-~" else c for c in katla(mahkeme))
        kos.append((O.Must, Q.const_score_query(Q.regex_query(sema, "mahkeme_k", ".*" + kac + ".*"), 0.0)))
    if yil_bas or yil_son:
        kos.append((O.Must, Q.const_score_query(Q.range_query(sema, "yil", tv.FieldType.Integer, int(yil_bas) if yil_bas else None, int(yil_son) if yil_son else None), 0.0)))
    return Q.boolean_query(kos) if len(kos) > 1 else govde


def _tv_adaylar(k, q, herhangi, mahkeme, yil_bas, yil_son, n):
    """İlk n aday, yalnız dizinden (diske dokunmadan): [(sıra anahtarı, satır numarası)]. Anahtar küçük = iyi."""
    _iz, ix, onbellek, _k = _tv_okuyucu(k)
    s = ix.searcher()
    sq = _tv_sorgu(ix, s, onbellek, q, herhangi, mahkeme, yil_bas, yil_son)
    if sq is None:
        return []
    r = s.search(sq, n, count=False)
    if not r.hits:
        return []
    rids = s.fast_field_values("rid", [h[1] for h in r.hits])
    return [(-h[0], rid) for rid, h in zip(rids, r.hits)]


def _ara_tantivy(k, q, herhangi, mahkeme, yil_bas, yil_son, n):
    """İlk n sonuç: [(sıra anahtarı, kaynak, (id, kimlik, mahkeme, esas, karar, tarih))]. Anahtar küçük = iyi (FTS5 bm25 gibi)."""
    adaylar = _tv_adaylar(k, q, herhangi, mahkeme, yil_bas, yil_son, n)
    satir = {x[0]: x for x in _kollu_oku(k, [rid for _, rid in adaylar], "SELECT id,kimlik,mahkeme,esas,karar,tarih FROM belge WHERE id=?", lambda x: x) if x}
    return [(skor, k, satir[rid]) for skor, rid in adaylar if rid in satir]


def _ara_fts(k, fts, mahkeme, yil_bas, yil_son, n):
    d = sqlite3.connect(paket_yolu(k))
    kos, par = ["ara MATCH ?"], [fts]
    if mahkeme:
        kos.append("b.mahkeme_k LIKE ?")
        par.append(f"%{katla(mahkeme)}%")
    if yil_bas:
        kos.append("b.yil >= ?")
        par.append(int(yil_bas))
    if yil_son:
        kos.append("b.yil <= ?")
        par.append(int(yil_son))
    sql = f"SELECT b.id,b.kimlik,b.mahkeme,b.esas,b.karar,b.tarih,bm25(ara) FROM ara JOIN belge b ON b.id=ara.rowid WHERE {' AND '.join(kos)} ORDER BY bm25(ara) LIMIT ?"
    cikti = []
    try:
        for r in d.execute(sql, par + [n]):
            cikti.append((r[6], k, r))
    finally:
        d.close()
    return cikti  # R-9: a broken index raises sqlite3.OperationalError; `ara` records the source as failed, never as "nothing relevant"


ATLA_AZAMI = 500  # R-44: the most results a search may skip (the relay holds the same number)
OKUMA_KOLU = 8  # aday metinleri diskten bu kadar kolla birlikte okunur (yavaş diskte sırayla okumak aramanın en uzun kısmıydı)


def _kollu_oku(kaynak, idler, sql, cevir):
    """Satır numaralarıyla tek tek okunan kayıtlar, aynı sırayla; bulunmayan için cevir(None). Her kol kendi salt-okunur
    bağlantısını açar (SQLite bağlantısı kollar arasında paylaşılmaz)."""
    def oku(parca):
        d = sqlite3.connect(f"file:{paket_yolu(kaynak)}?mode=ro", uri=True)
        try:
            return [cevir(d.execute(sql, (i,)).fetchone()) for i in parca]
        finally:
            d.close()

    idler = list(idler)
    if len(idler) <= 2:
        return oku(idler)
    from concurrent.futures import ThreadPoolExecutor

    n = min(OKUMA_KOLU, len(idler))
    with ThreadPoolExecutor(max_workers=n) as h:
        okunan = list(h.map(oku, [idler[k::n] for k in range(n)]))
    sonuc = [None] * len(idler)
    for k, parca in enumerate(okunan):
        for j, deger in enumerate(parca):
            sonuc[k + j * n] = deger
    return sonuc


def _metinler(kaynak, idler):
    """Verilen satır numaralarının metinleri, aynı sırayla."""
    return _kollu_oku(kaynak, idler, "SELECT z FROM metin WHERE id=?", lambda z: zlib.decompress(z[0]).decode("utf-8") if z else "")


ADAY_KATI = 2  # puanlamak için sayfa boyunun kaç katı aday okunur (her kaynaktan)


ORTA_BOY = 6000  # sıklık ölçüsünde "ortalama karar" boyu, karakter (bütün kaynaklar için aynı)
YER_SINIRI = 40  # bir kelimenin metindeki en çok bu kadar geçişine bakılır (uzun kararda puanlama süresi sınırlı kalsın)


def _en_dar_pencere(yerler):
    """Her kelimenin en az bir geçişini içeren en dar metin aralığının uzunluğu (karakter). yerler: kelime başına konum listesi."""
    olaylar = sorted((y, k) for k, liste in enumerate(yerler) for y in liste)
    sayac, var, sol, en = {}, 0, 0, None
    for sag in range(len(olaylar)):
        k = olaylar[sag][1]
        sayac[k] = sayac.get(k, 0) + 1
        if sayac[k] == 1:
            var += 1
        while var == len(yerler):
            genislik = olaylar[sag][0] - olaylar[sol][0]
            if en is None or genislik < en:
                en = genislik
            ks = olaylar[sol][1]
            sayac[ks] -= 1
            if sayac[ks] == 0:
                var -= 1
            sol += 1
    return en


def _puan(metin, parcalar, oran):
    """Bir kararın aramaya uygunluğu, 1-100. Üç ölçü: aranan kelime ve ifadelerin kaçı metinde geçiyor (30); bulunanlar
    metinde ne kadar bir arada (30: aynı cümlede tam puan, sayfalarca arayla sıfıra yakın); kelimeler kararın boyuna
    göre ne sıklıkta geçiyor (35: konuyu yalnız anarak geçen uzun kararı, konunun kendisi olan karardan ayırır);
    kaynağının en iyi sonucuna göre BM25 oranı (5, eşitlik bozar). Kaba kökün bulduğu başka kelime, sorulan kelimenin
    kendisi kadar saymaz: puan, bulunan kelimelerin sorulana yakınlığıyla 0,6 ile 1 arasında çarpılır. Aynı sorguda
    kararları sıralar; başka bir sorgunun puanıyla karşılaştırılmaz."""
    if not parcalar:
        return 1
    k = katla(metin)
    yerler = []
    benzerlik = []  # bulunan her parça için: sorulan kelimeye en yakın geçişi (0-1)
    for tur, deger in parcalar:
        if tur == "ifade":
            desen = re.escape(" ".join(deger))
        elif tur == "onek":
            desen = r"\b" + re.escape(kok(deger)) + r"\w*"
        else:
            desen = r"\b" + re.escape(deger) + r"\b"
        bulunan = [m for _, m in zip(range(YER_SINIRI), re.finditer(desen, k))]
        if bulunan:
            yerler.append([m.start() for m in bulunan])
            en_yakin = max(_kelime_yakinligi(deger, m.group()) for m in bulunan) if tur == "onek" else 1.0
            # sorulan kelime, bakılan ilk geçişlerin gerisinde de olabilir
            benzerlik.append(1.0 if en_yakin < 1 and re.search(r"\b" + re.escape(deger), k) else en_yakin)
    kapsama = len(yerler) / len(parcalar)
    # konunun ağırlığı: kelimeler kararın boyuna göre ne sıklıkta geçiyor. Kaynaktan bağımsız ölçülür (BM25'in sıklık
    # kısmı, sabit ortalama boyla): küçük bir kaynakta seyrek kelimeye verilen yüksek puan büyük kaynağın kararlarını ezmez.
    boy = 0.25 + 0.75 * len(k) / ORTA_BOY
    guc = sum(len(y) * 2.2 / (len(y) + 1.2 * boy) for y in yerler) / (2.2 * len(parcalar))
    if not yerler:
        yakin = 0.0
    elif len(yerler) == 1:
        yakin = 1.0 if len(parcalar) == 1 else 0.5
    else:
        en = _en_dar_pencere(yerler) or 0
        # kelime başına ~60 karakterlik aralık "bir arada" sayılır; 40 katında puan biter
        esik = 60 * len(yerler)
        yakin = 1.0 if en <= esik else max(0.0, 1.0 - (en - esik) / (esik * 40))
        yakin *= kapsama
    sorulan = 0.6 + 0.4 * sum(benzerlik) / len(benzerlik) if benzerlik else 1.0
    return max(1, min(100, round(sorulan * (30 * kapsama + 30 * yakin + 35 * min(1.0, guc) + 5 * max(0.0, min(1.0, oran))))))


def ara(q, kaynaklar=None, mahkeme="", yil_bas=None, yil_son=None, limit=15, atla=0, herhangi=False, motor=None):
    """motor=None: her kaynak kendi motoruyla (tantivy dizini tamamsa tantivy, yoksa FTS5); "fts5"/"tantivy": zorla (karşılaştırma için)."""
    fts = sorgu_kur(q, herhangi)
    if not fts:
        return {"donen": 0, "sonuclar": [], "sorgu": "", "aranan": [], "basarisiz": []}
    hazir = paketler()
    sec = [k for k in (kaynaklar or hazir) if k in hazir]
    parcalar = _parcala(q)
    n = (limit + atla) * ADAY_KATI
    # 1) her kaynağın en iyi n adayı, yalnız dizinden; BM25 kaynağın en iyisine oranlanır (kaynaklar arası ölçek farkı kalmaz)
    havuz = []  # (oran, sıra anahtarı, kaynak, satır numarası, hazır satır ya da None)
    basarisiz = []  # R-9: dizini okunamayan kaynaklar; "ilgili karar yok" ile karıştırılmaz
    for k in sec:
        try:
            if (motor or motor_of(k)) == "tantivy":
                bulunan = [(skor, rid, None) for skor, rid in _tv_adaylar(k, q, herhangi, mahkeme, yil_bas, yil_son, n)]
            else:
                bulunan = [(skor, r[0], r) for skor, _, r in _ara_fts(k, fts, mahkeme, yil_bas, yil_son, n)]
        except (OSError, ValueError, RuntimeError, sqlite3.Error):
            basarisiz.append(k)
            continue
        if k == OFIS and bulunan:  # geri çekilen (arşivlenen) karar aramada çıkmaz
            gizli = _ofis_arsivli()
            bulunan = [x for x in bulunan if x[1] not in gizli]
        if not bulunan:
            continue
        ust = max(-x[0] for x in bulunan) or 1.0
        havuz += [((-skor / ust) if ust > 0 else 0.0, skor, k, rid, r) for skor, rid, r in bulunan]
    # 2) kaynaklar birlikte sıralanır; diskten yalnız en iyi n adayın künyesi ve metni okunur, kaynaklar aynı anda
    havuz.sort(key=lambda x: (-x[0], x[1]))
    havuz = havuz[:n]
    kaynakca = {}
    for x in havuz:
        kaynakca.setdefault(x[2], []).append(x[3])

    def oku(k):
        satirlar = _kollu_oku(k, kaynakca[k], "SELECT b.id,b.kimlik,b.mahkeme,b.esas,b.karar,b.tarih,m.z FROM belge b LEFT JOIN metin m ON m.id=b.id WHERE b.id=?", lambda x: x)
        return k, {x[0]: x for x in satirlar if x}

    if len(kaynakca) > 1:
        from concurrent.futures import ThreadPoolExecutor

        with ThreadPoolExecutor(max_workers=len(kaynakca)) as h:
            okunan = dict(h.map(oku, list(kaynakca)))
    else:
        okunan = dict(oku(k) for k in kaynakca)
    adaylar = []
    for oran, skor, k, rid, _ in havuz:
        x = okunan.get(k, {}).get(rid)
        if not x:
            continue
        metin = zlib.decompress(x[6]).decode("utf-8") if x[6] else ""
        adaylar.append((_puan(metin, parcalar, oran), skor, k, x[:6], metin))
    adaylar.sort(key=lambda x: (-x[0], x[1]))
    sonuc = []
    for puan, _, k, r, metin in adaylar[atla : atla + limit]:
        sonuc.append({"kimlik": r[1], "kaynak": k, "mahkeme": r[2], "esas": r[3], "karar": r[4], "tarih": r[5], "puan": puan, "parca": _parca(metin, q), "uzunluk": len(metin)})
    return {"donen": len(sonuc), "sonuclar": sonuc, "sorgu": fts, "aranan": list(sec), "basarisiz": basarisiz}


def karar_getir(kimlik):
    k = kimlik.split(":", 1)[0]
    if k not in paketler():
        return None
    d = sqlite3.connect(paket_yolu(k))
    r = d.execute("SELECT b.id,b.mahkeme,b.esas,b.karar,b.tarih FROM belge b WHERE b.kimlik=?", (kimlik,)).fetchone()
    if not r:
        d.close()
        return None
    z = d.execute("SELECT z FROM metin WHERE id=?", (r[0],)).fetchone()
    d.close()
    cikti = {"kimlik": kimlik, "kaynak": k, "mahkeme": r[1], "esas": r[2], "karar": r[3], "tarih": r[4], "metin": zlib.decompress(z[0]).decode("utf-8")}
    if k == OFIS:
        cikti.update(ofis_bilgi(kimlik) or {})
    return cikti


# ---------- indirme işleri ----------
IS = {}  # kaynak -> {"durum", "dosya", "toplam", "hata"}
_kilit = threading.Lock()


def dosya_listesi(kaynak):
    with urllib.request.urlopen(API, timeout=60) as r:
        agac = json.load(r)
    return [(f["path"], f["size"]) for f in agac if f["type"] == "file" and f["path"].startswith(f"data/{kaynak}/") and f["path"].endswith(".parquet")]


def bos_alan_yeter(kaynak):
    """İndirme + dizin için yaklaşık 4 kat yer gerekir."""
    return shutil.disk_usage(KLASOR if os.path.exists(KLASOR) else os.path.dirname(KLASOR)).free > KAYNAKLAR[kaynak]["indirme_mb"] * 4 * 1_000_000


def _dizin_yetis(kaynak):
    """Tantivy paketinde, SQLite'a işlenen satırları dizine de işler (FTS5 paketinde bir şey yapmaz)."""
    d = _ac(kaynak)
    try:
        tv_mi = _paket_motoru(d, kaynak) == "tantivy"
    finally:
        d.close()
    if tv_mi:
        dizini_surdur(kaynak, rapor=lambda n, son, ust: IS[kaynak].update(dizinlenen=son, dizin_toplam=ust))


def indir(kaynak, tut=False):
    """Bir kaynağı indirip dizine alır. Yarım kalırsa aynı komut kaldığı yerden sürdürür."""
    if kaynak not in KAYNAKLAR or kaynak == OFIS:
        raise ValueError(f"bilinmeyen kaynak: {kaynak}")
    with _kilit:
        if IS.get(kaynak, {}).get("durum") in ("iniyor", "indeksleniyor"):
            return False
        IS[kaynak] = {"durum": "iniyor", "dosya": 0, "toplam": 0, "hata": ""}
    try:
        os.makedirs(KLASOR, exist_ok=True)
        if not bos_alan_yeter(kaynak):
            raise OSError("diskte yeterli yer yok")
        liste = dosya_listesi(kaynak)
        IS[kaynak]["toplam"] = len(liste)
        for i, (yol, _boyut) in enumerate(liste, 1):
            hedef = os.path.join(KLASOR, "indirilen", kaynak, os.path.basename(yol))
            os.makedirs(os.path.dirname(hedef), exist_ok=True)
            IS[kaynak].update(durum="iniyor", dosya=i)
            if not os.path.exists(hedef):
                gecici = hedef + ".parca"
                urllib.request.urlretrieve(TABAN + yol, gecici)
                os.replace(gecici, hedef)
            IS[kaynak]["durum"] = "indeksleniyor"
            parquet_isle(kaynak, hedef)
            _dizin_yetis(kaynak)
            if not tut:
                os.remove(hedef)
        paketi_tamamla(kaynak)
        IS[kaynak]["durum"] = "hazir"
    except Exception as e:  # noqa: BLE001
        IS[kaynak].update(durum="hata", hata=str(e)[:300])
    return True


def baslat(kaynak):
    t = threading.Thread(target=indir, args=(kaynak,), daemon=True)
    t.start()


_SAYI = {}


def karar_sayisi(kaynak):
    """Bir paketteki karar sayısı. Paket değişmedikçe bir kez sayılır ve hatırlanır: milyonlarca satırlık bir pakette
    COUNT(*) dakikalar sürer ve durum sorgusunu kilitler. Satırlar sırayla eklendiği için en büyük satır numarası
    sayıya eşittir ve anında okunur."""
    yol = paket_yolu(kaynak)
    try:
        iz = (os.path.getmtime(yol), os.path.getsize(yol))
    except OSError:
        return None
    onceki = _SAYI.get(kaynak)
    if onceki and onceki[0] == iz:
        return onceki[1]
    try:
        c = sqlite3.connect(f"file:{yol}?mode=ro", uri=True, timeout=5)
        n = c.execute("SELECT MAX(rowid) FROM belge").fetchone()[0] or 0
        c.close()
    except sqlite3.Error:
        return None
    _SAYI[kaynak] = (iz, n)
    return n


def _klasor_boyu(yol):
    t = 0
    for kok_, _alt, dosyalar in os.walk(yol):
        for f in dosyalar:
            try:
                t += os.path.getsize(os.path.join(kok_, f))
            except OSError:
                pass
    return t


def durum():
    cikti = []
    hazirlar = paketler()
    for k, b in KAYNAKLAR.items():
        if k == OFIS and k not in hazirlar:
            continue  # ilk ofis kararı eklenene dek kaynak listesinde görünmez
        d = {"kaynak": k, **b, "hazir": k in hazirlar, "is": IS.get(k, {"durum": "hazir" if k in hazirlar else "yok"})}
        if d["hazir"]:
            d["indirilen_karar"] = (karar_sayisi(k) or 0) - len(_ofis_arsivli()) if k == OFIS else karar_sayisi(k)
            d["motor"] = motor_of(k)
            d["disk_mb"] = round(os.path.getsize(paket_yolu(k)) / 1e6) + (round(_klasor_boyu(_tv_yol(k)) / 1e6) if d["motor"] == "tantivy" else 0)
        cikti.append(d)
    return cikti


VACUUM_ESIK = 100_000_000  # boşalan yer bundan azsa VACUUM yapılmaz


def yeniden_dizinle(kaynak, fts_sil=False, cikti=print, parti=None):
    """Hazır bir SQLite paketi için tantivy dizinini kurar: metni var olan dosyadan, satır sırasıyla, akarak okur (sabit bellek).
    Durdurulursa aynı komut son kayıtlı satırdan sürer. Dizin bitene kadar arama eski (FTS5) yoldan sürer.
    fts_sil: bitince eski FTS5 tablosunu siler ve VACUUM yapar (boş yer ister); varsayılan olarak silinmez."""
    if _tv() is None:
        raise SystemExit("tantivy kurulu değil: venv/bin/pip install -r requirements.txt")
    if kaynak not in KAYNAKLAR or not os.path.exists(paket_yolu(kaynak)):
        raise SystemExit(f"{kaynak}: paket yok")
    d = _ac(kaynak)
    tamam = _meta(d, "tamam")
    d.close()
    if tamam is None:
        raise SystemExit(f"{kaynak}: paket tamamlanmamış (önce indirme bitsin)")
    t0 = time.time()

    def rapor(n, son, ust):
        gecen = max(time.time() - t0, 1e-9)
        cikti(f"{kaynak}: bu çalıştırmada {n:,} karar dizinlendi; satır {son:,}/{ust:,}; {gecen:,.0f} sn; {n / gecen:,.0f} karar/sn")

    n = dizini_surdur(kaynak, rapor=rapor, tamamla=True, parti=parti)
    d = _ac(kaynak)
    d.execute("INSERT OR REPLACE INTO meta VALUES('motor','tantivy')")
    d.commit()
    var = _fts_var(d)
    d.close()
    _tv_unut(kaynak)
    mb = lambda b: f"{b / 1e6:,.0f} MB"  # noqa: E731
    klasor = os.path.dirname(paket_yolu(kaynak))
    cikti(f"{kaynak}: tantivy dizini tamam ({n:,} karar bu çalıştırmada). Arama artık tantivy ile.")
    cikti(f"  SQLite dosyası {mb(os.path.getsize(paket_yolu(kaynak)))}, tantivy dizini {mb(_klasor_boyu(_tv_yol(kaynak)))}, boş yer {mb(shutil.disk_usage(klasor).free)}")
    if not fts_sil:
        if var:
            cikti(f"  Eski FTS5 tablosu duruyor (artık kullanılmıyor). Yer açmak için (VACUUM sırasında kalan verinin iki katı kadar boş yer gerekir):\n    venv/bin/python ictihat.py yeniden-dizinle {kaynak} --fts-sil")
        return n
    d = _ac(kaynak)
    if var:
        d.execute("DROP TABLE ara")
        d.commit()
    sayfa, bos_sayfa, toplam = (d.execute(f"PRAGMA {x}").fetchone()[0] for x in ("page_size", "freelist_count", "page_count"))
    d.close()
    if bos_sayfa * sayfa < VACUUM_ESIK:
        cikti("  Silinecek/sıkıştırılacak bir şey yok.")
        return n
    gerek = (toplam - bos_sayfa) * sayfa * 2.2  # VACUUM geçici bir kopya yazar
    bos = shutil.disk_usage(klasor).free
    if bos < gerek:
        cikti(f"  FTS5 silindi ama VACUUM yapılmadı: {mb(gerek)} boş yer gerekir, {mb(bos)} var. Yer açıp aynı komutu yeniden çalıştırın.")
        return n
    os.environ.setdefault("SQLITE_TMPDIR", klasor)  # geçici dosya /tmp yerine bu diske yazılsın
    d = _ac(kaynak)
    boy = os.path.getsize(paket_yolu(kaynak))
    d.execute("VACUUM")
    d.close()
    cikti(f"  FTS5 silindi ve VACUUM yapıldı: SQLite dosyası {mb(boy)} → {mb(os.path.getsize(paket_yolu(kaynak)))}")
    return n


# ---------- HTTP ----------
def token_al():
    yol = os.path.join(KLASOR, "ayar.json")
    os.makedirs(KLASOR, exist_ok=True)
    if os.path.exists(yol):
        with open(yol, encoding="utf-8") as f:
            return json.load(f)["token"]
    t = secrets.token_urlsafe(24)
    # private from the first byte (güvenlik denetimi R-10): the file is created with mode 0600, never world-readable for a moment
    fd = os.open(yol, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump({"token": t}, f)
    os.chmod(yol, 0o600)
    return t


def baslangic_iletisi(herkese, port):
    """The start-up message. It never holds the access key: a log (journald, a console) is read by more people than the key's file."""
    return f"İçtihat hizmeti: http://{'0.0.0.0' if herkese else '127.0.0.1'}:{port}\nErişim anahtarı: {os.path.join(KLASOR, 'ayar.json')} dosyasında (görmek için: ictihat.py anahtar)\nKlasör: {KLASOR}"


# ---- uyku: makine yalnız biri çalışırken açık kalır (sahip, 25.11.2026) ----
# Her yetkili istek son etkinliği yazar; `uyku` komutu (systemd zamanlayıcısı, 2 dakikada bir) makine yeterince açıksa ve
# etkinlik eşikten eskiyse makineyi kapatır. Kapalı makine CPU ücreti almaz; disk ve veri durur. Uygulama sunucusu
# (aktarıcı) makineyi `POST /canli` ile uyandırır ve boşta saatini sıfırlar.
UYKU_DK = int(os.environ.get("KCD_ICTIHAT_UYKU_DK", "20"))
EN_AZ_ACIK_DK = 15
ISINDI = threading.Event()  # dizinler belleğe okundu
_ETKINLIK = {"t": 0.0, "yazilan": 0.0}


def etkinlik_yolu():
    return os.path.join(KLASOR, "son-etkinlik")


def etkinlik_yaz(simdi=None, her_zaman=False):
    """Son etkinliği bellekte tutar; dosyaya (durdurucu için) en çok 10 sn'de bir yazar."""
    t = time.time() if simdi is None else simdi
    _ETKINLIK["t"] = t
    if not her_zaman and t - _ETKINLIK["yazilan"] < 10:
        return
    _ETKINLIK["yazilan"] = t
    try:
        os.makedirs(KLASOR, exist_ok=True)
        with open(etkinlik_yolu(), "w", encoding="utf-8") as f:
            f.write(str(t))
    except OSError:
        pass


def uyku_karari(acik_sn, bos_sn, esik_dk=20, en_az_dk=EN_AZ_ACIK_DK):
    """Makine kapansın mı: yeterince uzun süredir açık VE son etkinlik eşikten eski. Hiçbir şeyi kapatmaz."""
    return acik_sn > en_az_dk * 60 and bos_sn > esik_dk * 60


def bos_sure(simdi, acik_sn, yol=None):
    """Son etkinlikten bu yana saniye; kayıt yoksa ya da okunamıyorsa açılıştan beri (kimse gelmemiş)."""
    try:
        with open(yol or etkinlik_yolu(), encoding="utf-8") as f:
            return max(0.0, simdi - float(f.read().strip()))
    except (OSError, ValueError):
        return acik_sn


def acik_suresi():
    with open("/proc/uptime", encoding="utf-8") as f:
        return float(f.read().split()[0])


def uyku(dene=False, kapat=None, simdi=None, acik_sn=None):
    """`uyku` komutu: karar verir; yalnızca karar evetse ve dene değilse makineyi kapatır. (karar, açık_sn, boş_sn) döndürür."""
    acik = acik_suresi() if acik_sn is None else acik_sn
    bos = bos_sure(time.time() if simdi is None else simdi, acik)
    karar = uyku_karari(acik, bos, UYKU_DK)
    if karar and not dene:
        (kapat or (lambda: subprocess.run(["systemctl", "poweroff"], check=False)))()
    return karar, acik, bos


# ---------- ofis kararları ve güncelleme (5.3b) ----------
# "ofis" kaynağı: avukatların uygulamadan eklediği kararlar. Diğer kaynaklarla aynı biçimde (SQLite paketi + arama dizini) tutulur,
# aynı aramada çıkar. Hiçbir karar diskten silinmez: geri çekilen karar arşive alınır (aramadan gizlenir, kayıt durur).
OFIS = "ofis"
OFIS_METIN_SINIRI = 2_000_000
_ofis_kilit = threading.Lock()
_AYLAR = {"ocak": 1, "subat": 2, "mart": 3, "nisan": 4, "mayis": 5, "haziran": 6, "temmuz": 7, "agustos": 8, "eylul": 9, "ekim": 10, "kasim": 11, "aralik": 12}
_AY_RE = "|".join(_AYLAR)
_NO = r"(\d{4}\s*/\s*\d+(?:\s*-\s*\d+)?)"  # 2023/1234 ya da genel kurul biçimi 2019/3-123


def tr_baslik(s):
    """"9. HUKUK DAİRESİ" → "9. Hukuk Dairesi" (Türkçe büyük/küçük harf kuralıyla)."""
    kucuk = s.replace("I", "ı").replace("İ", "i").lower()
    return " ".join((w[:1].replace("i", "İ").upper() + w[1:]) if w else w for w in kucuk.split(" "))


def _no(s):
    return re.sub(r"\s+", "", s)


def _tarih_iso(g, a, y):
    try:
        g, a, y = int(g), int(a), int(y)
    except (TypeError, ValueError):
        return ""
    return f"{y:04d}-{a:02d}-{g:02d}" if 1 <= g <= 31 and 1 <= a <= 12 and 1900 <= y <= 2100 else ""


def tarih_duzelt(t):
    """"12.03.2024" / "12/3/2024" / "2024-03-12" → "2024-03-12"; anlaşılmazsa boş."""
    t = (t or "").strip()
    m = re.fullmatch(r"(\d{4})-(\d{1,2})-(\d{1,2})", t)
    if m:
        return _tarih_iso(m[3], m[2], m[1])
    m = re.fullmatch(r"(\d{1,2})\s*[./]\s*(\d{1,2})\s*[./]\s*(\d{4})", t)
    return _tarih_iso(m[1], m[2], m[3]) if m else ""


def kunye_cikar(metin):
    """Karar metninin başlığından künyeyi okur: {mahkeme, daire, esas, karar, tarih}; bulunamayan alan boş kalır.
    Yargıtay, Danıştay, bölge adliye / bölge idare mahkemesi ve Anayasa Mahkemesi başlıkları. Okunan, avukata gösterilir ve düzeltilir."""
    orijinal = (metin or "")[:6000]
    k = katla(orijinal)  # uzunluk değişmez: konumlar orijinalle hizalı
    bas = k[:1500]
    mahkeme = daire = ""
    m = re.search(r"([a-z]+) bolge (adliye|idare) mahkemesi", bas)
    if m:
        mahkeme = tr_baslik(f"{orijinal[m.start(1):m.end(1)]} Bölge {'Adliye' if m[2] == 'adliye' else 'İdare'} Mahkemesi")
    elif "yargitay" in bas:
        mahkeme = "Yargıtay"
    elif "danistay" in bas:
        mahkeme = "Danıştay"
    elif "anayasa mahkemesi" in bas:
        mahkeme = "Anayasa Mahkemesi"
    d = re.search(r"\b(\d{1,2})\s*\.\s*(?:([a-z ]{3,30}?)\s*)?(dairesi|daire)\b", bas)
    if d and "esas" not in (d[2] or ""):
        ara_ = orijinal[d.start(2) : d.end(2)].strip() + " " if d[2] else ""
        daire = tr_baslik(f"{d[1]}. {ara_}{'Dairesi' if d[3] == 'dairesi' else 'Daire'}")
    else:
        g = re.search(r"((?:[a-z]+ )?(?:buyuk )?genel kurulu|(?:[a-z]+ ){1,2}daireleri kurulu|ictihadi birlestirme[a-z ]*kurulu)", bas)
        if g:
            daire = tr_baslik(orijinal[g.start(1) : g.end(1)].strip())
    esas = karar = ""
    govde = k[:4000]
    for desen in (rf"esas\s*(?:no|sayisi)?\s*[:.]?\s*{_NO}", rf"basvuru\s*(?:no|numarasi)?\s*[:.]?\s*{_NO}", rf"{_NO}\s*e\b\.?", rf"\be\s*\.\s*:?\s*{_NO}", rf"\be\s*:\s*{_NO}"):
        m = re.search(desen, govde)
        if m:
            esas = _no(m[1])
            govde = govde[: m.start()] + " " * (m.end() - m.start()) + govde[m.end() :]  # esas numarası karar sanılmasın
            break
    for desen in (rf"karar\s*(?:no|sayisi)?\s*[:.]?\s*{_NO}", rf"{_NO}\s*k\b\.?", rf"\bk\s*\.\s*:?\s*{_NO}", rf"\bk\s*:\s*{_NO}"):
        m = re.search(desen, govde)
        if m:
            karar = _no(m[1])
            break
    tarih = ""
    m = re.search(r"karar\s*(?:tarihi|gunu)\s*[:.]?\s*(\d{1,2})\s*[./]\s*(\d{1,2})\s*[./]\s*(\d{4})", k)
    if m:
        tarih = _tarih_iso(m[1], m[2], m[3])
    if not tarih:
        m = re.search(rf"karar\s*(?:tarihi|gunu)\s*[:.]?\s*(\d{{1,2}})\s*({_AY_RE})\s*(\d{{4}})", k)
        if m:
            tarih = _tarih_iso(m[1], _AYLAR[m[2]], m[3])
    if not tarih:
        m = re.search(r"\bt\s*[.:]\s*(\d{1,2})\s*[./]\s*(\d{1,2})\s*[./]\s*(\d{4})", k)
        if m:
            tarih = _tarih_iso(m[1], m[2], m[3])
    if not tarih:
        son = list(re.finditer(r"(\d{1,2})[./](\d{1,2})[./](\d{4})", katla(metin or "")[-1500:]))
        if son:
            tarih = _tarih_iso(son[-1][1], son[-1][2], son[-1][3])
    return {"mahkeme": mahkeme, "daire": daire, "esas": esas, "karar": karar, "tarih": tarih}


def _kunye_satiri(kn):
    return " ".join(x for x in (kn["mahkeme"], kn["daire"]) if x) + (f" E. {kn['esas']}" if kn["esas"] else "") + (f" K. {kn['karar']}" if kn["karar"] else "") + (f" T. {kn['tarih']}" if kn["tarih"] else "")


def _anahtar(kn):
    """Aynı karar: aynı mahkeme + daire + esas + karar (karar numarası yoksa tarih de katılır)."""
    ad = re.sub(r"\s+", " ", katla(f"{kn['mahkeme']} {kn['daire']}")).strip()
    return f"{ad}|{kn['esas']}|{kn['karar']}" + ("" if kn["karar"] else f"|{kn['tarih']}")


def _ofis_ac():
    d = _ac(OFIS)
    d.execute("CREATE TABLE IF NOT EXISTS ofis_ek(id INTEGER PRIMARY KEY, anahtar TEXT UNIQUE, daire TEXT, kim TEXT, zaman TEXT, dosya_no TEXT, metinsiz INT DEFAULT 0, arsiv INT DEFAULT 0, arsiv_kim TEXT, arsiv_zaman TEXT)")
    return d


def _ofis_var():
    return os.path.exists(paket_yolu(OFIS))


def _ofis_arsivli():
    if not _ofis_var():
        return set()
    try:
        d = sqlite3.connect(f"file:{paket_yolu(OFIS)}?mode=ro", uri=True)
        try:
            return {r[0] for r in d.execute("SELECT id FROM ofis_ek WHERE arsiv=1")}
        finally:
            d.close()
    except sqlite3.Error:
        return set()


def _ofis_hazirla(g, onizle=False):
    """İstekten künyeyi ve metni çıkarır: (künye, metin, metinsiz) ya da ({"kod": …}, None, None)."""
    metin = str(g.get("metin") or g.get("dosyaMetni") or "").strip()
    if len(metin) > OFIS_METIN_SINIRI:
        return {"kod": "metin_buyuk"}, None, None
    verilen = g.get("kunye") if isinstance(g.get("kunye"), dict) else {}
    okunan = kunye_cikar(metin) if metin else {}
    kn = {a: str(verilen.get(a) or "").strip() or okunan.get(a, "") for a in ("mahkeme", "daire", "esas", "karar", "tarih")}
    if kn["tarih"]:
        kn["tarih"] = tarih_duzelt(kn["tarih"])
        if not kn["tarih"]:
            return {"kod": "tarih_gecersiz"}, None, None
    for a in ("esas", "karar"):
        kn[a] = _no(kn[a])
        if kn[a] and not re.fullmatch(r"\d{4}/\d+(-\d+)?", kn[a]):
            return {"kod": f"{a}_gecersiz"}, None, None
    if onizle:  # önizleme okuduğunu olduğu gibi gösterir; eksik künyeyi avukat tamamlar
        return kn, metin, not metin
    if not kn["esas"] and not kn["karar"]:
        return {"kod": "kunye_eksik"}, None, None
    if not kn["mahkeme"] and not kn["daire"]:
        return {"kod": "mahkeme_eksik"}, None, None
    return kn, metin, not metin


def _ofis_ayni(d, kn):
    r = d.execute("SELECT id, arsiv FROM ofis_ek WHERE anahtar=?", (_anahtar(kn),)).fetchone()
    return (r[0], bool(r[1])) if r else None


def karar_ekle(g, onizle=False):
    """Bir kararı ofis kaynağına ekler (onizle=True: yalnız künyeyi okur ve aynısı var mı bakar). (http kodu, gövde) döndürür."""
    kim = str(g.get("kim") or "").strip()
    kn, metin, metinsiz = _ofis_hazirla(g, onizle)
    if metin is None:
        return 400, kn
    # "düzelt": eski kayıt aynı adımda arşive gider (silinmez) ve düzeltilmişi eklenir
    yerine = None
    if g.get("yerine"):
        try:
            yerine = int(str(g["yerine"]).split(":", 1)[-1])
        except ValueError:
            return 404, {"kod": "karar_yok"}
    if not onizle and not kim:
        return 400, {"kod": "kim_yok"}
    ayni = None
    if _ofis_var():
        d = _ofis_ac()
        try:
            ayni = _ofis_ayni(d, kn)
        finally:
            d.close()
    if onizle:
        govde = {"onizleme": {"kunye": kn, "ozet": _parca(metin, "", 300) if metin else "", "metinsiz": metinsiz}}
        if ayni:
            govde["ayni"] = f"{OFIS}:{ayni[0]}"
            govde["arsivde"] = ayni[1]
        return 200, govde
    if ayni and ayni[0] != yerine:
        return 409, {"kod": "zaten_var", "id": f"{OFIS}:{ayni[0]}", "arsivde": ayni[1]}
    with _ofis_kilit:
        d = _ofis_ac()
        try:
            if yerine is not None:
                if not d.execute("SELECT 1 FROM ofis_ek WHERE id=?", (yerine,)).fetchone():
                    return 404, {"kod": "karar_yok"}
                # eski kayıt künyesini yenisine bırakır: anahtarına bir ek alır, hiçbir şey silinmez; işlem tamamlanmazsa geri alınır
                d.execute("UPDATE ofis_ek SET anahtar=anahtar||?, arsiv=1, arsiv_kim=?, arsiv_zaman=? WHERE id=?", (f"#eski{yerine}", kim, time.strftime("%Y-%m-%d %H:%M:%S"), yerine))
            var = _ofis_ayni(d, kn)
            if var:  # iki kişi aynı anda eklerse ikincisi burada durur
                return 409, {"kod": "zaten_var", "id": f"{OFIS}:{var[0]}", "arsivde": var[1]}
            motor = _paket_motoru(d, OFIS)
            sonid = d.execute("SELECT COALESCE(MAX(id),0) FROM belge").fetchone()[0] + 1
            tam = metin or _kunye_satiri(kn)  # metin yoksa künyenin kendisi aranır
            yil = int(kn["tarih"][:4]) if kn["tarih"] else (int(kn["esas"][:4]) if kn["esas"] else None)
            ad = " ".join(x for x in (kn["mahkeme"], kn["daire"]) if x)
            d.execute("INSERT INTO belge VALUES(?,?,?,?,?,?,?,?)", (sonid, f"{OFIS}:{sonid}", ad, katla(ad), kn["esas"], kn["karar"], kn["tarih"], yil))
            d.execute("INSERT INTO metin VALUES(?,?)", (sonid, zlib.compress(tam.encode("utf-8"), 6)))
            if motor == "fts5":
                d.execute("INSERT INTO ara(rowid, metin) VALUES(?,?)", (sonid, katla(tam)))
            d.execute("INSERT INTO ofis_ek(id, anahtar, daire, kim, zaman, dosya_no, metinsiz) VALUES(?,?,?,?,?,?,?)", (sonid, _anahtar(kn), kn["daire"], kim, time.strftime("%Y-%m-%d %H:%M:%S"), str(g.get("dosyaNo") or "").strip(), int(metinsiz)))
            d.commit()
        finally:
            d.close()
        if motor == "tantivy":
            dizini_surdur(OFIS, tamamla=True, yigin=50_000_000, iplik=1)  # bu karar dizine girer; okuyucu dizin değişince kendini yeniler
        d = _ofis_ac()
        d.execute("INSERT OR REPLACE INTO meta VALUES('tamam', ?)", (time.strftime("%Y-%m-%d %H:%M:%S"),))
        d.commit()
        d.close()
    _SAYI.pop(OFIS, None)
    return 200, {"id": f"{OFIS}:{sonid}", "kunye": kn}


def karar_arsivle(kimlik, kim):
    """Kararı aramadan gizler; kayıt diskte kalır (hiçbir şey silinmez). (http kodu, gövde)."""
    try:
        n = int(str(kimlik).split(":", 1)[-1])
    except ValueError:
        return 404, {"kod": "karar_yok"}
    if not _ofis_var():
        return 404, {"kod": "karar_yok"}
    with _ofis_kilit:
        d = _ofis_ac()
        try:
            if not d.execute("SELECT 1 FROM ofis_ek WHERE id=?", (n,)).fetchone():
                return 404, {"kod": "karar_yok"}
            d.execute("UPDATE ofis_ek SET arsiv=1, arsiv_kim=?, arsiv_zaman=? WHERE id=?", (str(kim or "").strip(), time.strftime("%Y-%m-%d %H:%M:%S"), n))
            d.commit()
        finally:
            d.close()
    return 200, {"id": f"{OFIS}:{n}", "arsivde": True}


def ofis_bilgi(kimlik):
    """Bir ofis kararının kim / ne zaman / hangi dosya ve arşiv bilgisi (karar açılırken gösterilir); yoksa None."""
    if not _ofis_var():
        return None
    try:
        n = int(str(kimlik).split(":", 1)[-1])
    except ValueError:
        return None
    d = sqlite3.connect(f"file:{paket_yolu(OFIS)}?mode=ro", uri=True)
    try:
        r = d.execute("SELECT kim, zaman, dosya_no, metinsiz, arsiv FROM ofis_ek WHERE id=?", (n,)).fetchone()
    finally:
        d.close()
    return {"ekleyen": r[0], "eklendi": r[1], "dosya_no": r[2], "metinsiz": bool(r[3]), "arsivde": bool(r[4])} if r else None


# ---- güncelleme: yalnız veri setinde henüz alınmamış dosyalar ----
# Uydurma bir tarama yoktur: güncelleme, `indir`in kullandığı veri setinin (Hugging Face) dosya listesine bakar ve paketin henüz
# işlemediği parquet dosyalarını indirip ekler; mevcut kararlar yeniden yüklenmez. İndirilen dosyalar silinmez (yeni dosyalar azdır).
# Ofis kaynağı güncellenmez (içeriği avukatlardan gelir).
GUNCELLEME_SAAT = 24
_DURUM_KILIDI = threading.Lock()
_SON_TARIH = {}


def guncellenebilir(kaynak):
    return kaynak in KAYNAKLAR and kaynak != OFIS


def _guncelleme_yolu():
    return os.path.join(KLASOR, "guncelleme.json")


def guncelleme_durumu():
    try:
        with open(_guncelleme_yolu(), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def _guncelleme_yaz(kaynak, **kw):
    with _DURUM_KILIDI:
        st = guncelleme_durumu()
        st.setdefault(kaynak, {}).update(kw)
        os.makedirs(KLASOR, exist_ok=True)
        with open(_guncelleme_yolu() + ".gecici", "w", encoding="utf-8") as f:
            json.dump(st, f)
        os.replace(_guncelleme_yolu() + ".gecici", _guncelleme_yolu())


def yeni_dosyalar(kaynak, liste):
    """Veri setinin dosya listesinden, paketin henüz işlemediği olanlar."""
    d = sqlite3.connect(f"file:{paket_yolu(kaynak)}?mode=ro", uri=True)
    try:
        ham = [r[0][len("dosya:") :] for r in d.execute("SELECT k FROM meta WHERE k LIKE 'dosya:%'")]
    finally:
        d.close()
    # the marker is `<yol>:<içerik özeti>` (R-8); an old one is only the file name. What the listing can compare is the name.
    islenen = {os.path.basename(m.rsplit(":", 1)[0] if re.search(r":[0-9a-f]{16}$|:$", m) else m) for m in ham}
    return [(y, b) for y, b in liste if os.path.basename(y) not in islenen]


def guncelle(kaynak):
    """Hazır bir kaynağı günceller: yalnız yeni dosyalar iner. Arama sürerken çalışır. Başka bir iş sürüyorsa False döner."""
    if not guncellenebilir(kaynak) or kaynak not in paketler():
        raise ValueError(f"güncellenemez: {kaynak}")
    with _kilit:
        if IS.get(kaynak, {}).get("durum") in ("iniyor", "indeksleniyor", "guncelleniyor"):
            return False
        IS[kaynak] = {"durum": "guncelleniyor", "dosya": 0, "toplam": 0, "hata": ""}
    try:
        yeni = yeni_dosyalar(kaynak, dosya_listesi(kaynak))
        IS[kaynak]["toplam"] = len(yeni)
        if yeni and shutil.disk_usage(KLASOR).free < sum(b for _, b in yeni) * 4:
            raise OSError("diskte yeterli yer yok")
        eklenen = 0
        for i, (yol, _boyut) in enumerate(yeni, 1):
            hedef = os.path.join(KLASOR, "indirilen", kaynak, os.path.basename(yol))
            os.makedirs(os.path.dirname(hedef), exist_ok=True)
            IS[kaynak].update(durum="guncelleniyor", dosya=i)
            gecici = hedef + ".parca"
            urllib.request.urlretrieve(TABAN + yol, gecici)
            os.replace(gecici, hedef)
            IS[kaynak]["durum"] = "indeksleniyor"
            eklenen += parquet_isle(kaynak, hedef)
            _dizin_yetis(kaynak)
        if yeni:
            paketi_tamamla(kaynak)
            _SAYI.pop(kaynak, None)
            _SON_TARIH.pop(kaynak, None)
        _guncelleme_yaz(kaynak, kontrol=time.strftime("%Y-%m-%d %H:%M:%S"), eklenen=eklenen, hata="")
        IS[kaynak]["durum"] = "hazir"
    except Exception as e:  # noqa: BLE001
        IS[kaynak].update(durum="hata", hata=str(e)[:300])
        _guncelleme_yaz(kaynak, hata=str(e)[:300])
    return True


def guncelle_baslat(kaynak):
    threading.Thread(target=guncelle, args=(kaynak,), daemon=True).start()


def guncelleme_gerek(kaynak, simdi=None, saat=GUNCELLEME_SAAT):
    """Son başarılı kontrol `saat`ten eskiyse (ya da hiç yoksa) doğru."""
    son = guncelleme_durumu().get(kaynak, {}).get("kontrol")
    if not son:
        return True
    try:
        return (time.time() if simdi is None else simdi) - time.mktime(time.strptime(son, "%Y-%m-%d %H:%M:%S")) > saat * 3600
    except ValueError:
        return True


def otomatik_tur(simdi=None, calistir=guncelle):
    """Bir tur: günlük kontrolü gelmiş her hazır kaynağı sırayla günceller; güncellenenlerin listesi döner."""
    yapilan = []
    for k in paketler():
        if guncellenebilir(k) and guncelleme_gerek(k, simdi):
            try:
                if calistir(k) is not False:
                    yapilan.append(k)
            except Exception:  # noqa: BLE001  # bir kaynağın hatası ötekileri durdurmaz
                pass
    return yapilan


def otomatik_guncelle(bekle=3600):
    """Arka planda: dizinler belleğe okununca bir tur, sonra her saat yeniden bakar. Makine yalnız biri çalışırken açıktır;
    uyandığında son kontrol 24 saatten eskiyse güncellenir. Aramayı beklettirmez."""
    ISINDI.wait()
    while True:
        otomatik_tur()
        time.sleep(bekle)


def son_karar_tarihi(kaynak):
    """Kaynağın en yeni karar tarihi. Milyonlarca satırda tarama yavaştır: arka planda bir kez hesaplanır, o ana dek None."""
    if kaynak in _SON_TARIH:
        return _SON_TARIH[kaynak]
    _SON_TARIH[kaynak] = None

    def hesapla():
        try:
            c = sqlite3.connect(f"file:{paket_yolu(kaynak)}?mode=ro", uri=True, timeout=30)
            try:
                r = c.execute("SELECT MAX(tarih) FROM belge WHERE tarih IS NOT NULL AND tarih<>''").fetchone()
            finally:
                c.close()
            _SON_TARIH[kaynak] = (r[0] if r else None) or ""
        except sqlite3.Error:
            _SON_TARIH.pop(kaynak, None)

    threading.Thread(target=hesapla, daemon=True).start()
    return None


def kaynak_listesi():
    """Her kaynak için sayı, son karar tarihi, son kontrol ve güncellenebilir mi (ofis kaynağı ilk karardan sonra görünür)."""
    st = guncelleme_durumu()
    hazirlar = paketler()
    cikti = []
    for k, b in KAYNAKLAR.items():
        hazir = k in hazirlar
        if k == OFIS and not hazir:
            continue
        if k == OFIS:
            say = (karar_sayisi(k) or 0) - len(_ofis_arsivli())
            son = None
            c = sqlite3.connect(f"file:{paket_yolu(k)}?mode=ro", uri=True)
            try:
                r = c.execute("SELECT MAX(b.tarih) FROM belge b JOIN ofis_ek e ON e.id=b.id WHERE e.arsiv=0").fetchone()
                son = r[0] if r and r[0] else None
            finally:
                c.close()
        else:
            say = karar_sayisi(k) if hazir else 0
            son = son_karar_tarihi(k) if hazir else None
        cikti.append({
            "kaynak": k, "ad": b["ad"], "hazir": hazir, "karar": say or 0, "son_karar": son or None,
            "son_kontrol": st.get(k, {}).get("kontrol"), "hata": st.get(k, {}).get("hata", ""),
            "guncellenebilir": guncellenebilir(k) and hazir, "guncelleniyor": IS.get(k, {}).get("durum") == "guncelleniyor",
        })
    return cikti


class Isleyici(BaseHTTPRequestHandler):
    token = ""

    def log_message(self, *a):  # istek adresleri (sorgu metni) kayda geçmesin
        pass

    def _yanit(self, kod, govde):
        b = json.dumps(govde, ensure_ascii=False).encode("utf-8")
        self.send_response(kod)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        # no CORS headers (güvenlik denetimi R-13): the only caller is the relay, never a browser page
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_OPTIONS(self):
        self._yanit(204, {})

    def _yetkili(self):
        h = self.headers.get("Authorization", "")
        # compared as bytes: a header with a non-ASCII letter must be a plain refusal, not an error
        return h.startswith("Bearer ") and hmac.compare_digest(h[7:].encode("utf-8"), str(self.token).encode("utf-8"))

    def _sayfa(self):
        hazir = paketler()
        govde = (
            "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>"
            "<title>KCD İçtihat hizmeti</title><body style='font:16px system-ui;max-width:40em;margin:3em auto;padding:0 1em'>"
            "<h1>KCD İçtihat hizmeti çalışıyor</h1>"
            f"<p>Hazır kaynaklar: <b>{', '.join(KAYNAKLAR[k]['ad'] for k in hazir) or 'henüz yok'}</b>.</p>"
            "<p>Bu sayfada arama yoktur. Hizmet, KCD uygulamasının <b>Hukuk → İçtihat</b> sekmesinden kullanılır: oraya bu sayfanın adresini "
            "ve klasördeki <code>ayar.json</code> dosyasında duran <b>erişim anahtarını</b> girin (anahtar günlüğe yazılmaz). Kaynak indirmek de oradan yapılır.</p>"
            "<p style='color:#666'>Anahtar bu klasörde <code>ayar.json</code> dosyasındadır; kimseyle paylaşmayın.</p></body>"
        ).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(govde)))
        self.end_headers()
        self.wfile.write(govde)

    def do_GET(self):
        u = urlparse(self.path)
        if u.path in ("/", "/index.html"):
            return self._sayfa()
        if u.path == "/saglik":
            return self._yanit(200, {"ok": True})
        if not self._yetkili():
            return self._yanit(401, {"hata": "yetkisiz"})
        etkinlik_yaz()
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        if u.path == "/durum":
            return self._yanit(200, {"kaynaklar": durum()})
        if u.path == "/kaynaklar":
            return self._yanit(200, {"kaynaklar": kaynak_listesi()})
        if u.path == "/ara":
            kaynaklar = [x for x in q.get("kaynak", "").split(",") if x] or None
            try:
                limit = max(1, min(50, int(q.get("limit", "15"))))
                atla = max(0, int(q.get("atla", "0")))
                if atla > ATLA_AZAMI:  # R-44: the index is asked for (limit + atla) candidates; an unbounded skip is an unbounded read
                    return self._yanit(400, {"hata": "atla çok büyük"})
                for yil in (q.get("yil_bas"), q.get("yil_son")):
                    if yil not in (None, ""):
                        int(yil)
            except ValueError:
                return self._yanit(400, {"hata": "sayı geçersiz"})
            r = ara(q.get("q", ""), kaynaklar, q.get("mahkeme", ""), q.get("yil_bas"), q.get("yil_son"), limit, atla, q.get("herhangi") == "1")
            if r["aranan"] and len(r["basarisiz"]) == len(r["aranan"]):  # R-9: every source asked failed: not an empty answer
                return self._yanit(503, {"kod": "ictihat_kaynak_yok", "hata": "kaynak yanıt vermedi", "basarisiz": r["basarisiz"], "aranan": r["aranan"]})
            return self._yanit(200, r)
        if u.path == "/karar":
            r = karar_getir(q.get("kimlik", ""))
            return self._yanit(200 if r else 404, r or {"hata": "karar yok"})
        self._yanit(404, {"hata": "adres yok"})

    def do_POST(self):
        if not self._yetkili():
            return self._yanit(401, {"hata": "yetkisiz"})
        etkinlik_yaz()
        u = urlparse(self.path)
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return self._yanit(400, {"hata": "uzunluk geçersiz"})
        # the body is read only up to 5 MB (güvenlik denetimi R-13): a huge or negative length must not allocate or hang a thread
        if n < 0 or n > 5_000_000:
            return self._yanit(413, {"hata": "gövde çok büyük"})
        try:
            g = json.loads(self.rfile.read(n) or b"{}")
        except ValueError:
            return self._yanit(400, {"hata": "json geçersiz"})
        if u.path == "/canli":
            return self._yanit(200, {"hazir": ISINDI.is_set()})
        if u.path == "/karar":  # avukatın eklediği karar: ?onizle=1 yalnız künyeyi okur
            if not isinstance(g, dict):
                return self._yanit(400, {"kod": "istek_bozuk"})
            kod, govde = karar_ekle(g, onizle=parse_qs(u.query).get("onizle", [""])[0] == "1")
            return self._yanit(kod, govde)
        if u.path.startswith("/karar/") and u.path.endswith("/arsivle"):
            kod, govde = karar_arsivle(unquote(u.path[len("/karar/") : -len("/arsivle")]), g.get("kim", ""))
            return self._yanit(kod, govde)
        if u.path == "/guncelle":
            k = parse_qs(u.query).get("kaynak", [""])[0]
            if not guncellenebilir(k) or k not in paketler():
                return self._yanit(400, {"kod": "guncellenemez"})
            if IS.get(k, {}).get("durum") in ("iniyor", "indeksleniyor", "guncelleniyor"):
                return self._yanit(409, {"kod": "suruyor"})
            guncelle_baslat(k)
            return self._yanit(202, {"kaynak": k, "durum": "basladi"})
        if u.path == "/indir":
            k = g.get("kaynak", "")
            if k not in KAYNAKLAR or k == OFIS:
                return self._yanit(400, {"hata": "bilinmeyen kaynak"})
            if not bos_alan_yeter(k):
                return self._yanit(507, {"hata": "diskte yeterli yer yok"})
            baslat(k)
            return self._yanit(202, {"kaynak": k, "durum": "basladi"})
        if u.path == "/kaldir":
            k = g.get("kaynak", "")
            if k in KAYNAKLAR and k != OFIS and os.path.exists(paket_yolu(k)):  # ofis kararları kaldırılamaz
                os.remove(paket_yolu(k))
                for ek in ("-wal", "-shm"):
                    if os.path.exists(paket_yolu(k) + ek):
                        os.remove(paket_yolu(k) + ek)
                _tv_unut(k)
                shutil.rmtree(_tv_yol(k), ignore_errors=True)
                IS.pop(k, None)
                return self._yanit(200, {"kaldirildi": k})
            return self._yanit(404, {"hata": "paket yok"})
        self._yanit(404, {"hata": "adres yok"})


def isit(cikti=None):
    """Hazır tantivy dizinlerini baştan sona okur: dosyalar işletim sisteminin belleğine girer, ilk arama diskten
    okumayı beklemez (ölçüm: Yargıtay'da soğuk 5-11 sn, bellekte 0,1-0,3 sn). Dizinler belleğe sığdığı sürece işe yarar;
    sığmazsa zararsızdır, yalnız en son okunanlar bellekte kalır. Okunan bayt sayısını döndürür."""
    toplam = 0
    for k in paketler():
        if motor_of(k) != "tantivy":
            continue
        for kok_, _, dosyalar in os.walk(_tv_yol(k)):
            for ad in dosyalar:
                try:
                    with open(os.path.join(kok_, ad), "rb") as f:
                        while True:
                            parca = f.read(8 << 20)
                            if not parca:
                                break
                            toplam += len(parca)
                except OSError:
                    pass
        try:
            _ara_tantivy(k, "karar", False, "", None, None, 1)  # okuyucu açılsın, ilk aramaya kalmasın
        except (OSError, ValueError, RuntimeError):
            pass
        if cikti:
            cikti(f"{k}: dizin belleğe okundu ({toplam >> 20} MB toplam)")
            sys.stdout.flush()
    ISINDI.set()
    return toplam


def sunucu_kur(adres="127.0.0.1", port=8765, token=None):
    Isleyici.token = token or token_al()
    return ThreadingHTTPServer((adres, port), Isleyici)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    s = p.add_subparsers(dest="komut", required=True)
    sv = s.add_parser("sunucu", help="HTTP hizmetini başlatır")
    sv.add_argument("--port", type=int, default=8765)
    sv.add_argument("--herkese", action="store_true", help="ağdaki diğer cihazlar da bağlansın (anahtar şart)")
    ind = s.add_parser("indir", help="kaynakları indirir ve dizine alır")
    ind.add_argument("kaynaklar", nargs="+", choices=[k for k in KAYNAKLAR if k != OFIS])
    ind.add_argument("--tut", action="store_true", help="indirilen parquet dosyalarını silme")
    ic = s.add_parser("iceri", help="elindeki parquet dosyalarını kaynak klasör adına göre dizine alır (…/<kaynak>/x.parquet)")
    ic.add_argument("dosyalar", nargs="+")
    yd = s.add_parser("yeniden-dizinle", help="hazır paket için tantivy arama dizinini kurar (indirmeden; durdurulursa sürer)")
    yd.add_argument("kaynak", choices=[k for k in KAYNAKLAR if k != OFIS])
    yd.add_argument("--fts-sil", action="store_true", help="bitince eski FTS5 tablosunu sil ve VACUUM yap (boş yer ister)")
    yd.add_argument("--parti", type=int, default=None, help=argparse.SUPPRESS)
    ar = s.add_parser("ara", help="komut satırından arama")
    ar.add_argument("q")
    ar.add_argument("--kaynak", default="")
    ar.add_argument("--mahkeme", default="")
    ar.add_argument("--limit", type=int, default=5)
    uk = s.add_parser("uyku", help="makine yeterince açıksa ve kimse çalışmıyorsa kapatır (systemd zamanlayıcısı çalıştırır)")
    uk.add_argument("--dene", action="store_true", help="yalnız karar yazar, kapatmaz")
    s.add_parser("durum")
    s.add_parser("anahtar", help="erişim anahtarını yazar")
    a = p.parse_args(argv)
    if a.komut == "uyku":
        karar, acik, bos = uyku(a.dene)
        print(f"açık {int(acik)} sn, boşta {int(bos)} sn, eşik {UYKU_DK} dk: {'kapat' if karar else 'açık kal'}")
    elif a.komut == "sunucu":
        etkinlik_yaz(her_zaman=True)  # açılışı etkinlik say: ilk gelen kişiye süre tanınsın
        sv_ = sunucu_kur("0.0.0.0" if a.herkese else "127.0.0.1", a.port)
        print(baslangic_iletisi(a.herkese, a.port))
        threading.Thread(target=isit, args=(print,), daemon=True).start()
        threading.Thread(target=otomatik_guncelle, daemon=True).start()  # günde bir, arka planda (5.3b)
        sv_.serve_forever()
    elif a.komut == "indir":
        for k in a.kaynaklar:
            print(k, "…", flush=True)
            indir(k, a.tut)
            print(IS[k])
    elif a.komut == "iceri":
        for f in a.dosyalar:
            k = os.path.basename(os.path.dirname(os.path.abspath(f)))
            if k not in KAYNAKLAR:
                sys.exit(f"{f}: klasör adı bir kaynak değil ({', '.join(KAYNAKLAR)})")
            print(f, parquet_isle(k, f), "karar", flush=True)
            paketi_tamamla(k)
    elif a.komut == "yeniden-dizinle":
        yeniden_dizinle(a.kaynak, a.fts_sil, lambda m: print(m, flush=True), a.parti)
    elif a.komut == "ara":
        r = ara(a.q, [x for x in a.kaynak.split(",") if x] or None, a.mahkeme, limit=a.limit)
        print(json.dumps(r, ensure_ascii=False, indent=1))
    elif a.komut == "durum":
        print(json.dumps(durum(), ensure_ascii=False, indent=1))
    elif a.komut == "anahtar":
        print(token_al())


if __name__ == "__main__":
    main()
