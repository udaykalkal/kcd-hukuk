#!/usr/bin/env python3
"""KCD İçtihat hizmeti: Türk mahkeme kararları (mrfg/turkish-court-decisions, CC0) üzerinde yerel tam metin arama.

Tek dosya. Gerekli: Python 3.9+ ve `pip install pyarrow`. Veri kaynak kaynak indirilir (yargitay, danistay, emsal,
aym_norm, aym_bb); her kaynak kendi dosyasıdır, silmek o kaynağı kaldırır. Aramada Türkçe harfler düzleştirilir
(ı/İ/ş/ğ/ü/ö/ç), kelimeler ek alır (kira* → kira, kirası, kiralayan), "tırnaklı" ifade tam eşleşir.
Hiçbir şeyi dışarıya göndermez; yalnız indirirken huggingface.co'ya gider. Ayrıntı: README.md
"""
import argparse, hmac, json, os, re, secrets, shutil, sqlite3, sys, threading, time, urllib.request, zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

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
}

_TR = str.maketrans("ıİşŞğĞüÜöÖçÇâÂîÎûÛ", "iIsSgGuUoOcCaAiIuU")


def katla(s):
    """Türkçe harfleri düzleştirir ve küçültür; uzunluk değişmez (parçacık konumları metinle hizalı kalır)."""
    return (s or "").translate(_TR).lower()


def paket_yolu(kaynak):
    return os.path.join(KLASOR, "paket", f"{kaynak}.db")


def paketler():
    return [k for k in KAYNAKLAR if os.path.exists(paket_yolu(k)) and _hazir(k)]


def _hazir(kaynak):
    try:
        d = sqlite3.connect(paket_yolu(kaynak))
        try:
            return d.execute("SELECT v FROM meta WHERE k='tamam'").fetchone() is not None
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
        CREATE TABLE IF NOT EXISTS metin(id INTEGER PRIMARY KEY, z BLOB);
        CREATE VIRTUAL TABLE IF NOT EXISTS ara USING fts5(metin, content='', tokenize='unicode61 remove_diacritics 0');"""
    )
    return d


def parquet_isle(kaynak, yol, ilerle=None):
    """Bir parquet dosyasını paketin içine alır: arama dizini + sıkıştırılmış metin. Aynı dosya iki kez işlenmez."""
    import pyarrow.parquet as pq

    d = _ac(kaynak)
    ad = os.path.basename(yol)
    if d.execute("SELECT 1 FROM meta WHERE k=?", (f"dosya:{ad}",)).fetchone():
        d.close()
        return 0
    d.execute("PRAGMA journal_mode=WAL")
    n = 0
    pf = pq.ParquetFile(yol)
    sutunlar = ["id", "court", "esas_no", "karar_no", "karar_tarihi", "year", "text"]
    sonid = d.execute("SELECT COALESCE(MAX(id),0) FROM belge").fetchone()[0]
    for g in range(pf.num_row_groups):
        tab = pf.read_row_group(g, columns=sutunlar).to_pydict()
        for i in range(len(tab["id"])):
            sonid += 1
            metin = tab["text"][i] or ""
            mahkeme = tab["court"][i] if tab["court"][i] not in (None, "None") else ""
            d.execute("INSERT OR IGNORE INTO belge VALUES(?,?,?,?,?,?,?,?)", (sonid, tab["id"][i], mahkeme, katla(mahkeme), tab["esas_no"][i], tab["karar_no"][i], tab["karar_tarihi"][i], tab["year"][i]))
            d.execute("INSERT INTO metin VALUES(?,?)", (sonid, zlib.compress(metin.encode("utf-8"), 6)))
            d.execute("INSERT INTO ara(rowid, metin) VALUES(?,?)", (sonid, katla(metin)))
            n += 1
        d.commit()
        if ilerle:
            ilerle(g + 1, pf.num_row_groups)
    d.execute("INSERT OR REPLACE INTO meta VALUES(?,?)", (f"dosya:{ad}", str(n)))
    d.commit()
    d.close()
    return n


def paketi_tamamla(kaynak):
    d = _ac(kaynak)
    d.execute("INSERT INTO ara(ara) VALUES('optimize')")
    d.execute("INSERT OR REPLACE INTO meta VALUES('tamam', ?)", (time.strftime("%Y-%m-%d %H:%M:%S"),))
    d.commit()
    d.close()


# ---------- arama ----------
def kok(w):
    """Türkçe ekleri için kaba kök: uzun kelimenin son 3 harfi atılır (bedelinin → bedel*, tespiti → tesp*). Kısa kelime olduğu gibi kalır."""
    return w[: max(4, len(w) - 3)] if len(w) >= 6 else w


def sorgu_kur(q, herhangi=False):
    """Kullanıcının yazdığını FTS sorgusuna çevirir: tırnaklı ifade tam, kelime eki alır (>=3 harf), kısa kelime tam."""
    parcalar = []
    for t in re.findall(r'"[^"]+"|\S+', q or ""):
        if t.startswith('"'):
            kelimeler = re.findall(r"\w+", katla(t))
            if kelimeler:
                parcalar.append('"' + " ".join(kelimeler) + '"')
            continue
        for w in re.findall(r"\w+", katla(t)):
            parcalar.append(f'"{kok(w)}"*' if len(w) >= 3 else f'"{w}"')
    return (" OR " if herhangi else " ").join(parcalar)


def _parca(metin, q, uzun=320):
    k = katla(metin)
    en = -1
    for w in re.findall(r"\w{3,}", katla(re.sub(r'"', " ", q))):
        i = k.find(w)
        if i >= 0 and (en < 0 or i < en):
            en = i
    en = max(0, en - uzun // 3) if en >= 0 else 0
    s = metin[en : en + uzun].replace("\n", " ").strip()
    return ("…" if en > 0 else "") + s + ("…" if en + uzun < len(metin) else "")


def ara(q, kaynaklar=None, mahkeme="", yil_bas=None, yil_son=None, limit=10, atla=0, herhangi=False):
    fts = sorgu_kur(q, herhangi)
    if not fts:
        return {"donen": 0, "sonuclar": [], "sorgu": ""}
    sec = [k for k in (kaynaklar or paketler()) if k in paketler()]
    tum = []
    for k in sec:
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
        try:
            for r in d.execute(sql, par + [limit + atla]):
                tum.append((r[6], k, r))
        except sqlite3.OperationalError:
            pass
        finally:
            d.close()
    tum.sort(key=lambda x: x[0])
    sayfa = tum[atla : atla + limit]
    sonuc = []
    for skor, k, r in sayfa:
        d = sqlite3.connect(paket_yolu(k))
        z = d.execute("SELECT z FROM metin WHERE id=?", (r[0],)).fetchone()
        d.close()
        metin = zlib.decompress(z[0]).decode("utf-8") if z else ""
        sonuc.append({"kimlik": r[1], "kaynak": k, "mahkeme": r[2], "esas": r[3], "karar": r[4], "tarih": r[5], "parca": _parca(metin, q), "uzunluk": len(metin)})
    return {"donen": len(sonuc), "sonuclar": sonuc, "sorgu": fts}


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
    return {"kimlik": kimlik, "kaynak": k, "mahkeme": r[1], "esas": r[2], "karar": r[3], "tarih": r[4], "metin": zlib.decompress(z[0]).decode("utf-8")}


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


def indir(kaynak, tut=False):
    """Bir kaynağı indirip dizine alır. Yarım kalırsa aynı komut kaldığı yerden sürdürür."""
    if kaynak not in KAYNAKLAR:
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


def durum():
    cikti = []
    for k, b in KAYNAKLAR.items():
        d = {"kaynak": k, **b, "hazir": k in paketler(), "is": IS.get(k, {"durum": "hazir" if k in paketler() else "yok"})}
        if d["hazir"]:
            d["indirilen_karar"] = karar_sayisi(k)
            d["disk_mb"] = round(os.path.getsize(paket_yolu(k)) / 1e6)
        cikti.append(d)
    return cikti


# ---------- HTTP ----------
def token_al():
    yol = os.path.join(KLASOR, "ayar.json")
    os.makedirs(KLASOR, exist_ok=True)
    if os.path.exists(yol):
        with open(yol, encoding="utf-8") as f:
            return json.load(f)["token"]
    t = secrets.token_urlsafe(24)
    with open(yol, "w", encoding="utf-8") as f:
        json.dump({"token": t}, f)
    os.chmod(yol, 0o600)
    return t


class Isleyici(BaseHTTPRequestHandler):
    token = ""

    def log_message(self, *a):  # istek adresleri (sorgu metni) kayda geçmesin
        pass

    def _yanit(self, kod, govde):
        b = json.dumps(govde, ensure_ascii=False).encode("utf-8")
        self.send_response(kod)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_OPTIONS(self):
        self._yanit(204, {})

    def _yetkili(self):
        h = self.headers.get("Authorization", "")
        return h.startswith("Bearer ") and hmac.compare_digest(h[7:], self.token)

    def _sayfa(self):
        hazir = paketler()
        govde = (
            "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>"
            "<title>KCD İçtihat hizmeti</title><body style='font:16px system-ui;max-width:40em;margin:3em auto;padding:0 1em'>"
            "<h1>KCD İçtihat hizmeti çalışıyor</h1>"
            f"<p>Hazır kaynaklar: <b>{', '.join(KAYNAKLAR[k]['ad'] for k in hazir) or 'henüz yok'}</b>.</p>"
            "<p>Bu sayfada arama yoktur. Hizmet, KCD uygulamasının <b>Hukuk → İçtihat</b> sekmesinden kullanılır: oraya bu sayfanın adresini "
            "ve sunucuyu başlatırken ekrana yazılan <b>erişim anahtarını</b> girin. Kaynak indirmek de oradan yapılır.</p>"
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
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        if u.path == "/durum":
            return self._yanit(200, {"kaynaklar": durum()})
        if u.path == "/ara":
            kaynaklar = [x for x in q.get("kaynak", "").split(",") if x] or None
            try:
                limit = max(1, min(50, int(q.get("limit", "10"))))
                atla = max(0, int(q.get("atla", "0")))
            except ValueError:
                return self._yanit(400, {"hata": "sayı geçersiz"})
            r = ara(q.get("q", ""), kaynaklar, q.get("mahkeme", ""), q.get("yil_bas"), q.get("yil_son"), limit, atla, q.get("herhangi") == "1")
            return self._yanit(200, r)
        if u.path == "/karar":
            r = karar_getir(q.get("kimlik", ""))
            return self._yanit(200 if r else 404, r or {"hata": "karar yok"})
        self._yanit(404, {"hata": "adres yok"})

    def do_POST(self):
        if not self._yetkili():
            return self._yanit(401, {"hata": "yetkisiz"})
        u = urlparse(self.path)
        n = int(self.headers.get("Content-Length") or 0)
        try:
            g = json.loads(self.rfile.read(n) or b"{}")
        except ValueError:
            return self._yanit(400, {"hata": "json geçersiz"})
        if u.path == "/indir":
            k = g.get("kaynak", "")
            if k not in KAYNAKLAR:
                return self._yanit(400, {"hata": "bilinmeyen kaynak"})
            if not bos_alan_yeter(k):
                return self._yanit(507, {"hata": "diskte yeterli yer yok"})
            baslat(k)
            return self._yanit(202, {"kaynak": k, "durum": "basladi"})
        if u.path == "/kaldir":
            k = g.get("kaynak", "")
            if k in KAYNAKLAR and os.path.exists(paket_yolu(k)):
                os.remove(paket_yolu(k))
                IS.pop(k, None)
                return self._yanit(200, {"kaldirildi": k})
            return self._yanit(404, {"hata": "paket yok"})
        self._yanit(404, {"hata": "adres yok"})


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
    ind.add_argument("kaynaklar", nargs="+", choices=list(KAYNAKLAR))
    ind.add_argument("--tut", action="store_true", help="indirilen parquet dosyalarını silme")
    ic = s.add_parser("iceri", help="elindeki parquet dosyalarını kaynak klasör adına göre dizine alır (…/<kaynak>/x.parquet)")
    ic.add_argument("dosyalar", nargs="+")
    ar = s.add_parser("ara", help="komut satırından arama")
    ar.add_argument("q")
    ar.add_argument("--kaynak", default="")
    ar.add_argument("--mahkeme", default="")
    ar.add_argument("--limit", type=int, default=5)
    s.add_parser("durum")
    s.add_parser("anahtar", help="erişim anahtarını yazar")
    a = p.parse_args(argv)
    if a.komut == "sunucu":
        sv_ = sunucu_kur("0.0.0.0" if a.herkese else "127.0.0.1", a.port)
        print(f"İçtihat hizmeti: http://{'0.0.0.0' if a.herkese else '127.0.0.1'}:{a.port}\nErişim anahtarı: {Isleyici.token}\nKlasör: {KLASOR}")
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
    elif a.komut == "ara":
        r = ara(a.q, [x for x in a.kaynak.split(",") if x] or None, a.mahkeme, limit=a.limit)
        print(json.dumps(r, ensure_ascii=False, indent=1))
    elif a.komut == "durum":
        print(json.dumps(durum(), ensure_ascii=False, indent=1))
    elif a.komut == "anahtar":
        print(token_al())


if __name__ == "__main__":
    main()
