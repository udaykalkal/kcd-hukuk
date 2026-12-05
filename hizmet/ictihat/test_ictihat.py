import json, os, random, shutil, sqlite3, tempfile, threading, time, unittest, urllib.error, urllib.request

import pyarrow as pa
import pyarrow.parquet as pq

import ictihat as ic

KARARLAR = [
    ("yargitay:1", "9. Hukuk Dairesi", "2025/10", "2026/5", "2026-01-12", 2026, "İŞÇİNİN KIDEM TAZMİNATI haksız fesih nedeniyle istenmiştir. Zamanaşımı def'i reddedildi."),
    ("yargitay:2", "3. Hukuk Dairesi", "2024/7", "2025/9", "2025-03-01", 2025, "Kira bedelinin tespiti davasında kiracının itirazı yerindedir."),
    ("yargitay:3", "3. Hukuk Dairesi", "2010/7", "2011/9", "2011-03-01", 2011, "Kiralanan taşınmazın tahliyesi istenmiştir. Arabuluculuk dava şartı değildir."),
]


def parquet_yaz(klasor, ad="x.parquet", satirlar=KARARLAR):
    os.makedirs(klasor, exist_ok=True)
    t = pa.table({"id": [r[0] for r in satirlar], "court": [r[1] for r in satirlar], "esas_no": [r[2] for r in satirlar], "karar_no": [r[3] for r in satirlar], "karar_tarihi": [r[4] for r in satirlar], "year": pa.array([r[5] for r in satirlar], pa.int16()), "text": [r[6] for r in satirlar]})
    yol = os.path.join(klasor, ad)
    pq.write_table(t, yol)
    return yol


class Temel(unittest.TestCase):
    def setUp(self):
        self.kok = tempfile.mkdtemp()
        ic.KLASOR = os.path.join(self.kok, "veri")
        ic.IS.clear()
        self.yol = parquet_yaz(os.path.join(self.kok, "kaynak", "yargitay"))

    def tearDown(self):
        shutil.rmtree(self.kok, ignore_errors=True)

    def hazirla(self):
        ic.parquet_isle("yargitay", self.yol)
        ic.paketi_tamamla("yargitay")


class Arama(Temel):
    def test_parca_gerekce_penceresini_secer_ve_eslesme_basta_durur(self):
        """Uzun kararda parça, kelimenin ilk geçtiği olay özetinden değil, aranan kelimelerin toplandığı gerekçeden alınır;
        liste iki satır gösterdiği için eşleşme parçanın başında durur."""
        ozet = "Davacı kıdem alacağı istemiştir. " + "Dosyanın usul özeti uzun uzun anlatılmıştır. " * 60
        gerekce = "DEĞERLENDİRME VE GEREKÇE: Kıdem tazminatında işverenin haklı feshi ispatlanamamıştır. "
        metin = ozet + gerekce + "Bu nedenle davanın kabulüne karar verilmiştir. " * 5
        s = ic._parca(metin, "kıdem tazminatı haklı fesih")
        self.assertIn("haklı feshi ispatlanamamıştır", s)
        self.assertIn("Kıdem tazminatında", s[:200])
        self.assertLessEqual(len(s), 902)
        self.assertGreater(len(s), 320)
        # boş sorgu ve kısa metin eskisi gibi: baştan
        self.assertTrue(ic._parca(metin, "", 300).startswith("Davacı kıdem"))
        self.assertEqual(ic._parca("Kısa karar metni.", "karar"), "Kısa karar metni.")

    def test_katla_uzunlugu_korur(self):
        s = "İŞÇİNİN KIDEM ığüşöç"
        self.assertEqual(len(ic.katla(s)), len(s))
        self.assertEqual(ic.katla("İŞÇİ ı"), "isci i")

    def test_sorgu_kur(self):
        self.assertEqual(ic.sorgu_kur("kira bedelinin"), '"kira"* "bedeli"*')
        self.assertEqual(ic.sorgu_kur('"dava şartı" ve'), '"dava sarti" "ve"')
        self.assertEqual(ic.sorgu_kur("a b", True), '"a" OR "b"')
        self.assertEqual(ic.sorgu_kur("  !! "), "")

    def test_turkce_harf_ve_ek(self):
        self.hazirla()
        r = ic.ara("kidem tazminati")
        self.assertEqual([x["kimlik"] for x in r["sonuclar"]], ["yargitay:1"])
        self.assertIn("KIDEM", r["sonuclar"][0]["parca"])
        self.assertEqual([x["kimlik"] for x in ic.ara("kira bedelinin tespiti")["sonuclar"]], ["yargitay:2"])

    def test_tam_ifade_ve_suzgecler(self):
        self.hazirla()
        self.assertEqual([x["kimlik"] for x in ic.ara('"dava şartı"')["sonuclar"]], ["yargitay:3"])
        self.assertEqual(len(ic.ara("kira*")["sonuclar"]), 2)
        self.assertEqual([x["kimlik"] for x in ic.ara("kira", yil_bas=2020)["sonuclar"]], ["yargitay:2"])
        self.assertEqual([x["kimlik"] for x in ic.ara("kira", mahkeme="3. hukuk", yil_son=2015)["sonuclar"]], ["yargitay:3"])
        self.assertEqual(ic.ara("kira", mahkeme="ticaret")["sonuclar"], [])

    def test_puan_sirasi_ve_siniri(self):
        """Her sonuç 1-100 arası bir uygunluk puanı taşır; liste puana göre iner; iki kelimeyi de içeren karar yalnız birini içerenin üstündedir."""
        self.hazirla()
        r = ic.ara("kira tespiti tahliye", herhangi=True)
        puanlar = [x["puan"] for x in r["sonuclar"]]
        self.assertEqual(len(puanlar), 2)
        self.assertTrue(all(isinstance(p, int) and 1 <= p <= 100 for p in puanlar))
        self.assertEqual(puanlar, sorted(puanlar, reverse=True))
        self.assertGreater(puanlar[0], puanlar[1])
        tek = ic.ara("kira tespiti")["sonuclar"]
        self.assertEqual(tek[0]["kimlik"], "yargitay:2")
        self.assertGreaterEqual(tek[0]["puan"], 90)

    def test_sorulan_kelime_kaba_kokun_buldugu_baska_kelimeden_one_gecer(self):
        """05.12.2026: "davalı" "dava…" diye aranır; sorulan kelimeyi (ya da ekli halini) taşıyan karar, yalnız "dava" ya da
        "davacı" diyen karardan üstündedir. Sondaki t/d yumuşaması fark sayılmaz."""
        dolgu = " Mahkemece yapılan yargılama sonunda karar verilmiştir." * 20
        def puan(metin, q):
            return ic._puan(metin + dolgu, ic._parcala(q), 1.0)
        sorulan = puan("Davalı kusurludur. Davalı sorumludur.", "davalı")
        self.assertGreater(sorulan, puan("Davacı istemi. " * 8, "davalı"))
        self.assertGreater(sorulan, puan("Dava açılmış, dava görülmüş, dava reddedilmiş. " * 4, "davalı"))
        self.assertGreater(puan("Davalının kusuru.", "davalı"), puan("Davacının kusuru.", "davalı"))
        self.assertGreater(puan("Bono senet iptali.", "senedi"), puan("Üç sene geçmiştir.", "senedi"))
        # the asked word counts even when it first appears after many other words of the same stem
        gec = "Dava görüldü. " * (ic.YER_SINIRI + 5)
        self.assertGreater(puan(gec + "Davalı kusurlu.", "davalı"), puan(gec + "Davacı kusurlu.", "davalı"))
        # a word searched whole is scored as before
        self.assertEqual(puan("Kira parası ödenmiştir.", "kira"), puan("Kira borcu da ödenmiştir.", "kira"))
        # the order of the search itself
        kararlar = [("yargitay:%d" % i, "3. Hukuk Dairesi", "2025/%d" % i, "2026/%d" % i, "2026-01-12", 2026, m + dolgu) for i, m in enumerate(
            ["Dava açılmış, dava görülmüş, dava reddedilmiş. " * 4, "Davacı istemi. " * 8, "Davalı kusurludur. Davalı sorumludur."], 1)]
        ic.parquet_isle("yargitay", parquet_yaz(os.path.join(self.kok, "kaynak", "kelime"), satirlar=kararlar))
        ic.paketi_tamamla("yargitay")
        self.assertEqual(ic.ara("davalı")["sonuclar"][0]["kimlik"], "yargitay:3")

    def test_bir_arada_gecen_one_gecer(self):
        """Aranan kelimeleri yan yana içeren kısa karar, aynı kelimeleri sayfalarca arayla anan uzun kararın üstündedir."""
        dolgu = "Mahkemece dosya incelendi, taraflar dinlendi, deliller toplandı. " * 120
        kararlar = [
            ("yargitay:1", "2. Hukuk Dairesi", "2020/1", "2021/1", "2021-03-01", 2021, "Davacı kadın ziynet eşyası alacağını ispat edememiştir; ziynet eşyasının varlığını ispat yükü davacıdadır."),
            ("yargitay:2", "Genel Kurul", "2020/2", "2021/2", "2021-03-01", 2021, "Başvurucu ziynet konusunu anmıştır. " + dolgu + " Mülkiyet hakkı kapsamında eşya değerlendirildi. " + dolgu + " İspat külfeti tartışılmıştır."),
        ]
        ic.parquet_isle("yargitay", parquet_yaz(os.path.join(self.kok, "kaynak", "yakin"), satirlar=kararlar))
        ic.paketi_tamamla("yargitay")
        r = ic.ara("ziynet eşyası ispat")["sonuclar"]
        self.assertEqual([x["kimlik"] for x in r], ["yargitay:1", "yargitay:2"])
        self.assertGreaterEqual(r[0]["puan"] - r[1]["puan"], 15)
        self.assertEqual(ic._en_dar_pencere([[0, 500], [510], [505, 900]]), 10)

    def test_varsayilan_en_iyi_on_bes(self):
        cok = [(f"yargitay:{i}", "3. Hukuk Dairesi", f"2020/{i}", f"2021/{i}", "2021-03-01", 2021, "Kira bedelinin tespiti " + "ve tahliye " * (i % 4)) for i in range(1, 41)]
        ic.parquet_isle("yargitay", parquet_yaz(os.path.join(self.kok, "kaynak", "cok"), satirlar=cok))
        ic.paketi_tamamla("yargitay")
        r = ic.ara("kira tespiti")
        self.assertEqual(r["donen"], 15)

    def test_bos_ve_yok(self):
        self.hazirla()
        self.assertEqual(ic.ara("")["sonuclar"], [])
        self.assertEqual(ic.ara("kira", ["danistay"])["sonuclar"], [])

    def test_ayni_dosya_iki_kez_islenmez(self):
        self.assertEqual(ic.parquet_isle("yargitay", self.yol), 3)
        self.assertEqual(ic.parquet_isle("yargitay", self.yol), 0)

    def test_karar_getir(self):
        self.hazirla()
        k = ic.karar_getir("yargitay:2")
        self.assertIn("kiracının itirazı", k["metin"])
        self.assertIsNone(ic.karar_getir("yargitay:99"))
        self.assertIsNone(ic.karar_getir("emsal:1"))

    def test_tamamlanmamis_paket_aranmaz(self):
        ic.parquet_isle("yargitay", self.yol)  # paketi_tamamla çağrılmadı
        self.assertEqual(ic.paketler(), [])


class Sunucu(Temel):
    def setUp(self):
        super().setUp()
        self.hazirla()
        self.s = ic.sunucu_kur("127.0.0.1", 0, token="gizli")
        self.port = self.s.server_address[1]
        threading.Thread(target=self.s.serve_forever, daemon=True).start()

    def tearDown(self):
        self.s.shutdown()
        super().tearDown()

    def git(self, yol, token="gizli", govde=None):
        r = urllib.request.Request(f"http://127.0.0.1:{self.port}{yol}", data=None if govde is None else json.dumps(govde).encode(), headers={"Authorization": f"Bearer {token}"} if token else {})
        try:
            with urllib.request.urlopen(r) as y:
                return y.status, json.load(y)
        except urllib.error.HTTPError as e:
            try:
                return e.code, json.load(e)
            finally:
                e.close()

    def post(self, yol, token="gizli"):
        r = urllib.request.Request(f"http://127.0.0.1:{self.port}{yol}", data=b"{}", method="POST", headers={"Authorization": f"Bearer {token}"} if token else {})
        try:
            with urllib.request.urlopen(r) as y:
                return y.status, json.load(y)
        except urllib.error.HTTPError as e:
            try:
                return e.code, json.load(e)
            finally:
                e.close()

    def test_canli_anahtarli_hazir_bayragi_ve_etkinlik(self):
        self.assertEqual(self.post("/canli", token=None)[0], 401)
        ic.ISINDI.clear()
        ic._ETKINLIK["yazilan"] = 0.0
        self.assertEqual(self.post("/canli"), (200, {"hazir": False}))
        self.assertTrue(os.path.exists(ic.etkinlik_yolu()))
        ic.ISINDI.set()
        self.assertEqual(self.post("/canli"), (200, {"hazir": True}))

    def test_arama_ve_okuma_etkinlik_yazar(self):
        for yol in ("/ara?q=kira", "/karar?kimlik=yargitay:2"):
            if os.path.exists(ic.etkinlik_yolu()):
                os.remove(ic.etkinlik_yolu())
            ic._ETKINLIK["yazilan"] = 0.0
            self.git(yol)
            self.assertTrue(os.path.exists(ic.etkinlik_yolu()), yol)

    def test_ana_sayfa_acik_ve_veri_icermez(self):
        with urllib.request.urlopen(f"http://127.0.0.1:{self.port}/") as y:
            html = y.read().decode("utf-8")
        self.assertIn("çalışıyor", html)
        self.assertNotIn("gizli", html)
        self.assertNotIn("kıdem", html.lower())

    def test_saglik_acik_gerisi_anahtarli(self):
        self.assertEqual(self.git("/saglik", None), (200, {"ok": True}))
        self.assertEqual(self.git("/durum", None)[0], 401)
        self.assertEqual(self.git("/durum", "yanlis")[0], 401)
        self.assertEqual(self.git("/ara?q=kira", None)[0], 401)

    def test_ara_karar_durum(self):
        kod, d = self.git("/ara?q=kira%20bedelinin&limit=5")
        self.assertEqual(kod, 200)
        self.assertEqual(d["sonuclar"][0]["kimlik"], "yargitay:2")
        self.assertEqual(self.git("/karar?kimlik=yargitay:2")[1]["esas"], "2024/7")
        self.assertEqual(self.git("/karar?kimlik=yargitay:9")[0], 404)
        y = {k["kaynak"]: k for k in self.git("/durum")[1]["kaynaklar"]}
        self.assertTrue(y["yargitay"]["hazir"])
        self.assertEqual(y["yargitay"]["indirilen_karar"], 3)
        self.assertFalse(y["danistay"]["hazir"])
        self.assertEqual(self.git("/ara?q=kira&limit=abc")[0], 400)
        self.assertEqual(y["yargitay"]["motor"], "tantivy")
        self.assertNotIn("motor", y["danistay"])

    def test_kaldir_ve_bilinmeyen_kaynak(self):
        self.assertEqual(self.git("/indir", govde={"kaynak": "yok"})[0], 400)
        self.assertEqual(self.git("/kaldir", govde={"kaynak": "yargitay"})[0], 200)
        self.assertEqual(ic.paketler(), [])
        self.assertEqual(self.git("/kaldir", govde={"kaynak": "yargitay"})[0], 404)


class Indirme(Temel):
    def test_indir_dosya_dosya_ve_parquet_silinir(self):
        kaynak_klasor = os.path.join(self.kok, "uzak")
        parquet_yaz(os.path.join(kaynak_klasor, "data", "yargitay"), "a.parquet", KARARLAR[:2])
        parquet_yaz(os.path.join(kaynak_klasor, "data", "yargitay"), "b.parquet", KARARLAR[2:])
        ic.TABAN = "file://" + kaynak_klasor + "/"
        ic.dosya_listesi = lambda k: [("data/yargitay/a.parquet", 1), ("data/yargitay/b.parquet", 1)]
        ic.indir("yargitay")
        self.assertEqual(ic.IS["yargitay"]["durum"], "hazir")
        self.assertEqual(len(ic.ara("kira")["sonuclar"]), 2)
        self.assertEqual(os.listdir(os.path.join(ic.KLASOR, "indirilen", "yargitay")), [])
        self.assertEqual(ic.durum()[0]["indirilen_karar"], 3)

    def test_hata_durumu_yazilir(self):
        def kotu(_k):
            raise OSError("ağ yok")

        ic.dosya_listesi = kotu
        ic.indir("emsal")
        self.assertEqual(ic.IS["emsal"]["durum"], "hata")
        self.assertIn("ağ yok", ic.IS["emsal"]["hata"])
        self.assertEqual(ic.paketler(), [])


# ---------- tantivy motoru: birkaç yüz kararlık yapay paket ----------
DOLGU = ["taraf", "dosya", "hakim", "mahkeme", "karar", "temyiz", "davali", "davaci", "vekil", "gider", "yargilama", "bilirkisi", "rapor", "delil", "tanik", "ifade", "itiraz", "sure", "ilam", "hukum"]
YER = ["9. Hukuk Dairesi", "3. Hukuk Dairesi", "11. Ceza Dairesi", "Hukuk Genel Kurulu"]
KIDEM = ["yargitay:101", "yargitay:18", "yargitay:251", "yargitay:6"]


def yapay_kararlar(n=400, tohum=7):
    """Dolgu kelimelerden n karar; aranan kelimeler yalnız bilerek yerleştirilen kararlarda geçer (sonuç kümeleri bilinir)."""
    r = random.Random(tohum)
    yerlesim = {  # karar sırası -> eklenecek yazı
        5: "işçinin KIDEM TAZMİNATI istemi", 17: "kıdem tazminatının hesabı", 100: "ihbar ve kıdem tazminatı", 250: "kidem tazminatı alacağı kabul edildi",
        7: "kira bedelinin tespiti istemi", 8: "kira bedeli tespit edildi kira kira kira", 9: "kiracının tespit talebi ve kira bedeli", 300: "kiralanan yerin tahliyesi",
        40: "arabuluculuk dava şartıdır", 41: "dava şartı yokluğu", 42: "şart dava ayrı yazıldı", 43: "davanın şartı eksik",
        60: "ONAMA kararı verildi", 61: "ıslah ve çürütme", 62: "ığdır ilçesi çağrı",
    }
    out = []
    for i in range(n):
        metin = " ".join(r.choice(DOLGU) for _ in range(30))
        if i in yerlesim:
            metin = metin[:80] + " " + yerlesim[i] + " " + metin[80:]
        out.append((f"yargitay:{i + 1}", YER[i % 4], f"20{10 + i % 15}/{i}", f"20{11 + i % 15}/{i}", "2020-01-01", 2000 + i % 25, metin))
    return out


class MotorTemel(unittest.TestCase):
    def setUp(self):
        self.kok = tempfile.mkdtemp()
        ic.KLASOR = os.path.join(self.kok, "veri")
        ic.IS.clear()
        self.eski_motor = ic.MOTOR
        self.kararlar = yapay_kararlar()
        self.yol = parquet_yaz(os.path.join(self.kok, "kaynak", "yargitay"), satirlar=self.kararlar)

    def tearDown(self):
        ic.MOTOR = self.eski_motor
        ic._tv_unut("yargitay")
        shutil.rmtree(self.kok, ignore_errors=True)

    def eski_paket(self):
        """Eski yolla (FTS5) kurulmuş, tamamlanmış paket."""
        ic.MOTOR = "fts5"
        ic.parquet_isle("yargitay", self.yol)
        ic.paketi_tamamla("yargitay")
        ic.MOTOR = self.eski_motor

    def kimlikler(self, *a, **k):
        return [x["kimlik"] for x in ic.ara(*a, **k)["sonuclar"]]

    def sayi(self):
        return ic._tv_dizin("yargitay", False).searcher().num_docs

    def kesici(self, kacinci):
        """kacinci kayıttan sonra KeyboardInterrupt atan ilerleme çağrısı (durdurmayı taklit eder)."""
        sayac = []

        def kes(n, son, ust):
            sayac.append(son)
            if len(sayac) == kacinci:
                raise KeyboardInterrupt

        return kes


class TantivyMotoru(MotorTemel):
    SORGULAR = [
        ("kidem tazminati", {}),
        ("KIDEM TAZMİNATI", {}),
        ("kira bedelinin tespiti", {}),
        ("kira*", {}),
        ('"dava şartı"', {}),
        ('"dava sarti" ve', {}),
        ("dava sart", {}),
        ("kidem kira", {"herhangi": True}),
        ("islah cagri", {}),
        ("ığdır", {}),
        ("kira", {"mahkeme": "3. hukuk"}),
        ("kira", {"mahkeme": "ceza"}),
        ("kira tespit", {"yil_bas": 2010, "yil_son": 2012}),
        ("kira", {"yil_son": 2005}),
        ("kidem", {"yil_bas": 2024}),
        ("onama", {}),
    ]

    def test_ayni_sonuc_kumesi_iki_motorda(self):
        self.eski_paket()
        ic.yeniden_dizinle("yargitay", cikti=lambda m: None, parti=60)
        self.assertEqual(ic.motor_of("yargitay"), "tantivy")
        for q, k in self.SORGULAR:
            k = {"limit": 50, **k}
            a, b = self.kimlikler(q, motor="fts5", **k), self.kimlikler(q, motor="tantivy", **k)
            self.assertEqual(sorted(a), sorted(b), q)
            self.assertLess(len(a), 50, q)
        self.assertEqual(sorted(self.kimlikler("kidem tazminati", motor="tantivy", limit=50)), KIDEM)
        self.assertEqual(len(self.kimlikler("hakim karar", motor="tantivy", limit=3)), 3)

    def test_siralama_ilk_sonuc_ve_sonuc_sekli(self):
        self.eski_paket()
        ic.yeniden_dizinle("yargitay", cikti=lambda m: None)
        for q, bas in (("kira bedelinin tespiti", 3), ("kira", 2)):
            a, b = ic.ara(q, motor="fts5"), ic.ara(q, motor="tantivy")
            # ön ekli kelimenin puanı FTS5'te tek terim, tantivy'de kelime başına: yakın puanların sırası değişebilir, kümesi değişmez
            self.assertEqual({x["kimlik"] for x in a["sonuclar"][:bas]}, {x["kimlik"] for x in b["sonuclar"][:bas]}, q)
            self.assertEqual(a["sorgu"], b["sorgu"])
        # iki motor aynı kararları bulur ve en üstteki aynıdır; puanı birbirine çok yakın kararların sırası motora göre değişebilir
        # (02.12.2026: yayın denetiminde 101 ile 251 yer değiştirdi), o yüzden sıra değil küme karşılaştırılır
        f, t = self.kimlikler("kidem tazminati", motor="fts5"), self.kimlikler("kidem tazminati", motor="tantivy")
        self.assertEqual(sorted(f), sorted(t))
        self.assertEqual(f[0], t[0])
        # üç sözcüğün üçü de geçen üç karar; sözcükleri yazıldığı biçimiyle taşıyan en üsttedir (05.12.2026)
        uc = self.kimlikler("kira bedelinin tespiti", motor="tantivy", limit=3)
        self.assertEqual((uc[0], set(uc)), ("yargitay:8", {"yargitay:8", "yargitay:9", "yargitay:10"}))
        r = ic.ara("kidem tazminati", motor="tantivy")["sonuclar"]
        self.assertEqual(set(r[0]), {"kimlik", "kaynak", "mahkeme", "esas", "karar", "tarih", "puan", "parca", "uzunluk"})
        self.assertTrue(all("tazmin" in x["parca"].lower() or "tazmin" in ic.katla(x["parca"]) for x in r))

    def test_bos_ve_bilinmeyen_kaynak(self):
        ic.parquet_isle("yargitay", self.yol)
        ic.paketi_tamamla("yargitay")
        self.assertEqual(ic.motor_of("yargitay"), "tantivy")
        self.assertEqual(ic.ara("")["sonuclar"], [])
        self.assertEqual(ic.ara("  !! ")["sonuclar"], [])
        self.assertEqual(ic.ara("kira", ["danistay"])["sonuclar"], [])
        self.assertEqual(ic.ara("zzzyok")["sonuclar"], [])
        self.assertEqual(ic.ara("kira", mahkeme="ticaret")["sonuclar"], [])
        self.assertEqual(len(ic.ara("kira*", limit=2, atla=1)["sonuclar"]), 2)

    def test_yeni_paket_fts5_tablosu_olmadan_kurulur(self):
        ic.parquet_isle("yargitay", self.yol)
        ic.paketi_tamamla("yargitay")
        d = sqlite3.connect(ic.paket_yolu("yargitay"))
        self.assertIsNone(d.execute("SELECT 1 FROM sqlite_master WHERE name='ara'").fetchone())
        d.close()
        self.assertEqual(sorted(self.kimlikler("kidem tazminati", limit=50)), KIDEM)

    def test_tamamlanmamis_tantivy_paketi_aranmaz(self):
        ic.parquet_isle("yargitay", self.yol)
        ic.dizini_surdur("yargitay")  # dizin kurulur ama paket tamamlanmadı
        self.assertEqual(ic.paketler(), [])
        self.assertEqual(ic.ara("kira")["sonuclar"], [])
        ic.paketi_tamamla("yargitay")
        self.assertEqual(ic.paketler(), ["yargitay"])

    def test_yarim_dizin_eski_yoldan_aranir(self):
        self.eski_paket()
        with self.assertRaises(KeyboardInterrupt):
            ic.dizini_surdur("yargitay", rapor=self.kesici(1), tamamla=True, parti=50)
        self.assertEqual(ic.motor_of("yargitay"), "fts5")  # dizin tamam değil
        self.assertEqual(sorted(self.kimlikler("kidem tazminati", limit=50)), KIDEM)
        self.assertEqual(ic.durum()[0]["motor"], "fts5")

    def test_yeniden_dizinle_durdurulup_surdurulur(self):
        self.eski_paket()
        with self.assertRaises(KeyboardInterrupt):
            ic.dizini_surdur("yargitay", rapor=self.kesici(2), tamamla=True, parti=100)
        self.assertEqual(ic._tv_durum("yargitay")["son"], 200)
        self.assertEqual(self.sayi(), 200)
        # kayıt yapılmış ama ilerleme dosyası yazılamadan durmuş gibi: bekleyen satır dizinde var
        ic._tv_durum_yaz("yargitay", son=100, bekleyen=200)
        mesajlar = []
        ic.yeniden_dizinle("yargitay", cikti=mesajlar.append, parti=100)
        self.assertEqual(self.sayi(), 400)  # çift kayıt yok, eksik yok
        self.assertEqual(ic.motor_of("yargitay"), "tantivy")
        self.assertTrue(any("tantivy dizini tamam" in m for m in mesajlar))
        self.assertTrue(any("--fts-sil" in m for m in mesajlar))  # FTS5 silinmedi, ne yapılacağı yazıldı
        self.assertEqual(ic.yeniden_dizinle("yargitay", cikti=lambda m: None), 0)  # bitmiş işi tekrar çalıştırmak bir şey eklemez
        self.assertEqual(self.sayi(), 400)

    def test_bekleyen_satir_dizinde_yoksa_bastan_islenir(self):
        self.eski_paket()
        with self.assertRaises(KeyboardInterrupt):
            ic.dizini_surdur("yargitay", rapor=self.kesici(1), parti=100)
        ic._tv_durum_yaz("yargitay", son=100, bekleyen=300)  # 300 hiç yazılmadı
        ic.yeniden_dizinle("yargitay", cikti=lambda m: None, parti=100)
        self.assertEqual(self.sayi(), 400)

    def test_fts_sil_yer_acar_ve_arama_surer(self):
        self.eski_paket()
        mesajlar = []
        onceki, ic.VACUUM_ESIK = ic.VACUUM_ESIK, 0
        self.addCleanup(setattr, ic, "VACUUM_ESIK", onceki)
        boy = os.path.getsize(ic.paket_yolu("yargitay"))
        ic.yeniden_dizinle("yargitay", fts_sil=True, cikti=mesajlar.append)
        self.assertLess(os.path.getsize(ic.paket_yolu("yargitay")), boy)
        d = sqlite3.connect(ic.paket_yolu("yargitay"))
        self.assertIsNone(d.execute("SELECT 1 FROM sqlite_master WHERE name='ara'").fetchone())
        d.close()
        self.assertTrue(any("VACUUM" in m for m in mesajlar))
        self.assertEqual(sorted(self.kimlikler("kidem tazminati", limit=50)), KIDEM)
        self.assertIsNotNone(ic.karar_getir("yargitay:6"))

    def test_okuyucu_yeni_kayitla_yenilenir(self):
        ic.parquet_isle("yargitay", self.yol)
        ic.paketi_tamamla("yargitay")
        self.assertEqual(self.kimlikler("zzzeklenen"), [])
        yol2 = parquet_yaz(os.path.join(self.kok, "kaynak", "yargitay"), "y.parquet", [("yargitay:900", "9. Hukuk Dairesi", "1/1", "1/1", "2026-01-01", 2026, "zzzeklenen kelime")])
        ic.parquet_isle("yargitay", yol2)
        ic.paketi_tamamla("yargitay")
        self.assertEqual(self.kimlikler("zzzeklenen"), ["yargitay:900"])

    def test_isit_dizini_okur(self):
        """Başlangıçta ısıtma hazır tantivy dizinlerinin baytlarını okur; dizin yokken sıfır döner ve hata vermez."""
        self.assertEqual(ic.isit(), 0)
        ic.parquet_isle("yargitay", self.yol)
        ic.paketi_tamamla("yargitay")
        self.assertGreater(ic.isit(), 0)
        ic.KLASOR = os.path.join(self.kok, "bos")
        self.assertEqual(ic.isit(), 0)

    def test_durum_motoru_bildirir(self):
        self.eski_paket()
        self.assertEqual(ic.durum()[0]["motor"], "fts5")
        ic.yeniden_dizinle("yargitay", cikti=lambda m: None)
        self.assertEqual(ic.durum()[0]["motor"], "tantivy")
        self.assertNotIn("motor", ic.durum()[1])  # kurulu olmayan kaynak


class Uyku(Temel):
    def test_karar_acik_sure_ve_bosta_esigi(self):
        dk = 60
        self.assertFalse(ic.uyku_karari(10 * dk, 60 * dk, 20))  # yeni açıldı: kapanmaz
        self.assertFalse(ic.uyku_karari(16 * dk, 19 * dk, 20))  # eşiğin altında boşta
        self.assertFalse(ic.uyku_karari(16 * dk, 20 * dk, 20))  # tam eşik: henüz değil
        self.assertTrue(ic.uyku_karari(16 * dk, 21 * dk, 20))
        self.assertFalse(ic.uyku_karari(15 * dk, 99 * dk, 20))  # tam 15 dk açık: henüz değil
        self.assertTrue(ic.uyku_karari(120 * dk, 30 * dk, 20))
        self.assertFalse(ic.uyku_karari(120 * dk, 30 * dk, 45))  # eşik ayarla değişir

    def test_bos_sure_dosyadan_yoksa_acilistan(self):
        self.assertEqual(ic.bos_sure(1000.0, 777.0), 777.0)  # kayıt yok
        ic._ETKINLIK["yazilan"] = 0.0
        ic.etkinlik_yaz(simdi=900.0, her_zaman=True)
        self.assertEqual(ic.bos_sure(1000.0, 777.0), 100.0)
        with open(ic.etkinlik_yolu(), "w") as f:
            f.write("bozuk")
        self.assertEqual(ic.bos_sure(1000.0, 777.0), 777.0)

    def test_komut_yalniz_karar_evetse_kapatir(self):
        ic.etkinlik_yaz(simdi=1000.0, her_zaman=True)
        kapandi = []
        k, _, _ = ic.uyku(kapat=lambda: kapandi.append(1), simdi=1000.0 + 25 * 60, acik_sn=3600)
        self.assertTrue(k)
        self.assertEqual(kapandi, [1])
        k, _, _ = ic.uyku(kapat=lambda: kapandi.append(2), simdi=1000.0 + 5 * 60, acik_sn=3600)
        self.assertFalse(k)
        k, _, _ = ic.uyku(dene=True, kapat=lambda: kapandi.append(3), simdi=1000.0 + 25 * 60, acik_sn=3600)
        self.assertTrue(k)
        self.assertEqual(kapandi, [1])  # dene: kapatmaz

    def test_etkinlik_dosyasi_sik_yazilmaz(self):
        ic._ETKINLIK["yazilan"] = 0.0
        ic.etkinlik_yaz(simdi=500.0)
        ic.etkinlik_yaz(simdi=505.0)
        self.assertEqual(float(open(ic.etkinlik_yolu()).read()), 500.0)
        ic.etkinlik_yaz(simdi=511.0)
        self.assertEqual(float(open(ic.etkinlik_yolu()).read()), 511.0)


KUNYELER = [
    ("T.C.\nYARGITAY\n9. HUKUK DAİRESİ\nESAS NO : 2023/1234\nKARAR NO : 2024/567\nKARAR TARİHİ : 12.03.2024\nDavacı vekili dava dilekçesinde...", ("Yargıtay", "9. Hukuk Dairesi", "2023/1234", "2024/567", "2024-03-12")),
    ("Yargıtay 3. Hukuk Dairesi 2022/5678 E., 2023/910 K.\nTaraflar arasındaki davanın incelenmesi... Karar verildi. 03.05.2023", ("Yargıtay", "3. Hukuk Dairesi", "2022/5678", "2023/910", "2023-05-03")),
    ("T.C. DANIŞTAY\n4. DAİRE\nEsas No : 2021/321\nKarar No : 2022/654\nİstemin özeti... 15/06/2022 tarihinde oybirliğiyle karar verildi.", ("Danıştay", "4. Daire", "2021/321", "2022/654", "2022-06-15")),
    ("İSTANBUL BÖLGE ADLİYE MAHKEMESİ 12. HUKUK DAİRESİ\nESAS NO: 2022/100\nKARAR NO: 2023/200\nKARAR TARİHİ: 01/02/2023", ("İstanbul Bölge Adliye Mahkemesi", "12. Hukuk Dairesi", "2022/100", "2023/200", "2023-02-01")),
    ("ANKARA BÖLGE İDARE MAHKEMESİ 2. İDARİ DAVA DAİRESİ\nESAS NO : 2020/55\nKARAR NO : 2021/77\nKARAR TARİHİ : 9.9.2021", ("Ankara Bölge İdare Mahkemesi", "2. İdari Dava Dairesi", "2020/55", "2021/77", "2021-09-09")),
    ("T.C. ANAYASA MAHKEMESİ\nESAS SAYISI : 2019/45\nKARAR SAYISI : 2021/12\nKARAR GÜNÜ : 14/5/2021\nİPTAL DAVASI", ("Anayasa Mahkemesi", "", "2019/45", "2021/12", "2021-05-14")),
    ("Anayasa Mahkemesi E.2019/45, K.2021/12, T.14/5/2021 sayılı kararı", ("Anayasa Mahkemesi", "", "2019/45", "2021/12", "2021-05-14")),
    ("T.C. ANAYASA MAHKEMESİ BİRİNCİ BÖLÜM KARAR BİREYSEL BAŞVURU (AHMET YILMAZ) Başvuru Numarası: 2018/12345 Karar Tarihi: 3/2/2021", ("Anayasa Mahkemesi", "", "2018/12345", "", "2021-02-03")),
    ("T.C. YARGITAY HUKUK GENEL KURULU E. 2019/3-123 K. 2021/45 T. 17.2.2021", ("Yargıtay", "Hukuk Genel Kurulu", "2019/3-123", "2021/45", "2021-02-17")),
    ("T.C. DANIŞTAY İDARİ DAVA DAİRELERİ KURULU Esas No : 2018/1048 Karar No : 2020/1051 Karar Tarihi : 5 Mart 2020", ("Danıştay", "İdari Dava Daireleri Kurulu", "2018/1048", "2020/1051", "2020-03-05")),
    ("YARGITAY 12. CEZA DAİRESİ 2020/1234 E. 2021/5678 K.\nSanık hakkında... 11.05.2021 tarihinde karar verildi.", ("Yargıtay", "12. Ceza Dairesi", "2020/1234", "2021/5678", "2021-05-11")),
]

ORNEK = {"mahkeme": "Yargıtay", "daire": "9. Hukuk Dairesi", "esas": "2023/1234", "karar": "2024/567", "tarih": "2024-03-12"}


class OfisKararlari(Temel):
    def tearDown(self):
        ic._tv_unut("ofis")
        super().tearDown()

    def ekle(self, metin="Kiracının tahliyesi için zamanaşımı itirazı yerindedir; ihtiyaç sebebi ispatlanmıştır.", kunye=None, onizle=False, kim="ayse@example.test", **ek):
        return ic.karar_ekle({"metin": metin, "kunye": kunye or ORNEK, "kim": kim, **ek}, onizle)

    def test_kunye_okuma_on_baslik(self):
        for metin, bekle in KUNYELER:
            with self.subTest(metin[:40]):
                k = ic.kunye_cikar(metin)
                self.assertEqual((k["mahkeme"], k["daire"], k["esas"], k["karar"], k["tarih"]), bekle)

    def test_kunye_bos_metinde_bos(self):
        self.assertEqual(ic.kunye_cikar("Sıradan bir yazı."), {"mahkeme": "", "daire": "", "esas": "", "karar": "", "tarih": ""})

    def test_onizleme_kunyeyi_okur_ve_bir_sey_eklemez(self):
        kod, g = ic.karar_ekle({"metin": KUNYELER[0][0]}, onizle=True)
        self.assertEqual(kod, 200)
        self.assertEqual(g["onizleme"]["kunye"]["esas"], "2023/1234")
        self.assertIn("Davacı vekili", g["onizleme"]["ozet"])
        self.assertNotIn("ayni", g)
        self.assertFalse(os.path.exists(ic.paket_yolu("ofis")))
        # künyesi okunamayan metin de önizlenir (eksik alanı avukat girer); ekleme ise reddedilir
        kod, g = ic.karar_ekle({"metin": "Sıradan bir yazı."}, onizle=True)
        self.assertEqual((kod, g["onizleme"]["kunye"]["esas"]), (200, ""))
        self.assertEqual(ic.karar_ekle({"metin": "Sıradan bir yazı.", "kim": "a"})[0], 400)

    def test_eklenen_karar_hemen_aranir_ve_ofis_olarak_isaretlenir(self):
        self.hazirla()
        kod, g = self.ekle(dosyaNo="K-2024-001")
        self.assertEqual((kod, g["id"]), (200, "ofis:1"))
        r = ic.ara("zamanaşımı itirazı ispatlanmıştır")["sonuclar"]
        self.assertEqual([x["kimlik"] for x in r], ["ofis:1"])
        self.assertEqual((r[0]["kaynak"], r[0]["mahkeme"], r[0]["esas"], r[0]["tarih"]), ("ofis", "Yargıtay 9. Hukuk Dairesi", "2023/1234", "2024-03-12"))
        # ikinci karar da hemen aranır; ilk karar yerinde kalır
        self.ekle(metin="Boşanma davasında nafaka takdiri.", kunye={**ORNEK, "esas": "2023/9", "karar": "2024/9"})
        self.assertEqual([x["kimlik"] for x in ic.ara("nafaka takdiri")["sonuclar"]], ["ofis:2"])
        self.assertEqual(len(ic.ara("ispatlanmıştır")["sonuclar"]), 1)
        a = ic.karar_getir("ofis:1")
        self.assertEqual((a["ekleyen"], a["dosya_no"], a["arsivde"]), ("ayse@example.test", "K-2024-001", False))
        self.assertTrue(a["eklendi"])
        # diğer kaynaklar etkilenmez
        self.assertEqual([x["kimlik"] for x in ic.ara("kira bedelinin")["sonuclar"]], ["yargitay:2"])

    def test_ayni_karar_ikinci_kez_reddedilir(self):
        self.ekle()
        kod, g = self.ekle(metin="Başka bir metin ama aynı künye.")
        self.assertEqual((kod, g["kod"], g["id"]), (409, "zaten_var", "ofis:1"))
        # mahkeme yazımı/büyük harf farkı aynı karardır
        kod, g = self.ekle(kunye={**ORNEK, "daire": "9. HUKUK DAİRESİ"})
        self.assertEqual(kod, 409)
        # önizleme aynısını gösterir
        kod, g = self.ekle(onizle=True)
        self.assertEqual((kod, g["ayni"]), (200, "ofis:1"))
        # esas ya da karar farklıysa başka karardır
        self.assertEqual(self.ekle(kunye={**ORNEK, "karar": "2024/568"})[0], 200)

    def test_arsivle_aramadan_gizler_kayit_diskte_kalir(self):
        self.ekle()
        self.assertEqual(len(ic.ara("tahliyesi")["sonuclar"]), 1)
        self.assertEqual(ic.karar_arsivle("ofis:1", "mehmet@example.test"), (200, {"id": "ofis:1", "arsivde": True}))
        self.assertEqual(ic.ara("tahliyesi")["sonuclar"], [])
        k = ic.karar_getir("ofis:1")
        self.assertIn("tahliyesi", k["metin"])  # silinmedi
        self.assertTrue(k["arsivde"])
        d = sqlite3.connect(ic.paket_yolu("ofis"))
        self.assertEqual(d.execute("SELECT arsiv, arsiv_kim FROM ofis_ek WHERE id=1").fetchone(), (1, "mehmet@example.test"))
        self.assertEqual(d.execute("SELECT COUNT(*) FROM belge").fetchone()[0], 1)
        d.close()
        # aynı künye arşivdeyken yeniden eklenmez, arşivde olduğu söylenir
        kod, g = self.ekle()
        self.assertEqual((kod, g["arsivde"]), (409, True))
        self.assertEqual(ic.karar_arsivle("ofis:9", "x")[0], 404)

    def test_duzelt_eskiyi_arsive_alir_duzeltilmisi_ekler_hicbir_sey_silinmez(self):
        self.ekle()
        # aynı künye, düzeltilmiş metin: tek adımda
        kod, g = ic.karar_ekle({"kunye": ORNEK, "metin": "Düzeltilmiş metin: tahliyesi", "kim": "mehmet@example.test", "yerine": "ofis:1"})
        self.assertEqual((kod, g["id"]), (200, "ofis:2"))
        d = sqlite3.connect(ic.paket_yolu("ofis"))
        self.assertEqual(d.execute("SELECT id, arsiv FROM ofis_ek ORDER BY id").fetchall(), [(1, 1), (2, 0)])
        self.assertEqual(d.execute("SELECT COUNT(*) FROM belge").fetchone()[0], 2)  # eski kayıt diskte
        d.close()
        self.assertTrue(ic.karar_getir("ofis:1")["arsivde"])
        # olmayan kaydı düzeltmek bir şey yazmaz
        self.assertEqual(ic.karar_ekle({"kunye": {**ORNEK, "karar": "2024/999"}, "kim": "x@example.test", "yerine": "ofis:99"})[0], 404)
        d = sqlite3.connect(ic.paket_yolu("ofis"))
        self.assertEqual(d.execute("SELECT COUNT(*) FROM ofis_ek").fetchone()[0], 2)
        d.close()
        # düzeltilen künye başka bir kararla çakışırsa eski kayıt arşive gitmez
        self.ekle(kunye={**ORNEK, "karar": "2024/568"})
        kod, g = ic.karar_ekle({"kunye": {**ORNEK, "karar": "2024/568"}, "kim": "x@example.test", "yerine": "ofis:2"})
        self.assertEqual(kod, 409)
        d = sqlite3.connect(ic.paket_yolu("ofis"))
        self.assertEqual(d.execute("SELECT arsiv FROM ofis_ek WHERE id=2").fetchone()[0], 0)
        d.close()

    def test_metinsiz_yalniz_kunye_kunyeyle_aranir(self):
        kod, g = ic.karar_ekle({"kunye": ORNEK, "kim": "ayse@example.test"})
        self.assertEqual(kod, 200)
        self.assertEqual([x["kimlik"] for x in ic.ara("2023/1234")["sonuclar"]], ["ofis:1"])
        self.assertTrue(ic.karar_getir("ofis:1")["metinsiz"])

    def test_gecersiz_girdiler(self):
        self.assertEqual(ic.karar_ekle({"metin": "x", "kim": "a"}), (400, {"kod": "kunye_eksik"}))
        self.assertEqual(ic.karar_ekle({"kunye": {"esas": "2023/1"}, "kim": "a"}), (400, {"kod": "mahkeme_eksik"}))
        self.assertEqual(ic.karar_ekle({"kunye": {**ORNEK, "tarih": "32.13.2024"}, "kim": "a"}), (400, {"kod": "tarih_gecersiz"}))
        self.assertEqual(ic.karar_ekle({"kunye": {**ORNEK, "esas": "abc"}, "kim": "a"}), (400, {"kod": "esas_gecersiz"}))
        self.assertEqual(ic.karar_ekle({"kunye": ORNEK}), (400, {"kod": "kim_yok"}))
        self.assertEqual(ic.karar_ekle({"metin": "x" * (ic.OFIS_METIN_SINIRI + 1), "kunye": ORNEK, "kim": "a"}), (400, {"kod": "metin_buyuk"}))
        self.assertFalse(os.path.exists(ic.paket_yolu("ofis")))

    def test_kaynak_listesi(self):
        self.hazirla()
        l = {k["kaynak"]: k for k in ic.kaynak_listesi()}
        self.assertNotIn("ofis", l)  # ilk karara dek görünmez
        self.assertTrue(l["yargitay"]["guncellenebilir"])
        self.assertEqual(l["yargitay"]["karar"], 3)
        self.assertFalse(l["danistay"]["guncellenebilir"])  # hazır değil
        self.ekle()
        self.ekle(kunye={**ORNEK, "karar": "2024/9"})
        ic.karar_arsivle("ofis:2", "a")
        l = {k["kaynak"]: k for k in ic.kaynak_listesi()}
        self.assertEqual((l["ofis"]["karar"], l["ofis"]["son_karar"], l["ofis"]["guncellenebilir"]), (1, "2024-03-12", False))
        durum = {k["kaynak"]: k for k in ic.durum()}
        self.assertEqual(durum["ofis"]["indirilen_karar"], 1)

    def test_ofis_indirilmez_ve_kaldirilamaz(self):
        with self.assertRaises(ValueError):
            ic.indir("ofis")
        with self.assertRaises(ValueError):
            ic.guncelle("ofis")


class Guncelleme(Temel):
    def setUp(self):
        super().setUp()
        self.hazirla()
        yeni = [("yargitay:10", "9. Hukuk Dairesi", "2026/1", "2026/2", "2026-11-20", 2026, "Yeni çıkan karar: haksız fesih ve kıdem tazminatı.")]
        self.yeni = parquet_yaz(os.path.join(self.kok, "yeni"), "yeni.parquet", yeni)
        self.liste = [("data/yargitay/x.parquet", 10), ("data/yargitay/yeni.parquet", 10)]
        self.indirilen = []
        self.eski = (ic.dosya_listesi, urllib.request.urlretrieve)
        ic.dosya_listesi = lambda k: self.liste

        def getir(adres, hedef):
            self.indirilen.append(adres)
            shutil.copy(self.yeni, hedef)

        urllib.request.urlretrieve = getir

    def tearDown(self):
        ic.dosya_listesi, urllib.request.urlretrieve = self.eski
        ic._tv_unut("yargitay")
        super().tearDown()

    def test_yalniz_yeni_dosya_iner_ve_aranir(self):
        self.assertEqual(ic.yeni_dosyalar("yargitay", self.liste), [("data/yargitay/yeni.parquet", 10)])
        self.assertTrue(ic.guncelle("yargitay"))
        self.assertEqual(len(self.indirilen), 1)
        self.assertTrue(self.indirilen[0].endswith("data/yargitay/yeni.parquet"))
        self.assertEqual(ic.IS["yargitay"]["durum"], "hazir")
        self.assertEqual(sorted(x["kimlik"] for x in ic.ara("haksız fesih")["sonuclar"]), ["yargitay:1", "yargitay:10"])
        self.assertEqual(ic.karar_sayisi("yargitay"), 4)
        # ikinci güncelleme yeni bir şey indirmez; kontrol zamanı yazılır
        ic.guncelle("yargitay")
        self.assertEqual(len(self.indirilen), 1)
        self.assertTrue(ic.guncelleme_durumu()["yargitay"]["kontrol"])
        self.assertEqual(ic.guncelleme_durumu()["yargitay"]["hata"], "")

    def test_hata_kaydedilir_ve_arama_surer(self):
        def patla(k):
            raise OSError("ağ yok")

        ic.dosya_listesi = patla
        ic.guncelle("yargitay")
        self.assertEqual(ic.IS["yargitay"]["durum"], "hata")
        self.assertIn("ağ yok", ic.guncelleme_durumu()["yargitay"]["hata"])
        self.assertNotIn("kontrol", ic.guncelleme_durumu()["yargitay"])  # başarısız kontrol sayılmaz
        self.assertEqual(len(ic.ara("kira bedelinin")["sonuclar"]), 1)

    def test_gunluk_kontrol_zamani(self):
        self.assertTrue(ic.guncelleme_gerek("yargitay"))  # hiç kontrol yok
        ic._guncelleme_yaz("yargitay", kontrol="2026-11-24 10:00:00")
        simdi = time.mktime(time.strptime("2026-11-25 09:00:00", "%Y-%m-%d %H:%M:%S"))
        self.assertFalse(ic.guncelleme_gerek("yargitay", simdi))
        self.assertTrue(ic.guncelleme_gerek("yargitay", simdi + 2 * 3600))

    def test_otomatik_tur_yalniz_zamani_gelenleri_gunceller(self):
        cagrilan = []
        self.assertEqual(ic.otomatik_tur(calistir=lambda k: cagrilan.append(k)), ["yargitay"])
        ic._guncelleme_yaz("yargitay", kontrol=time.strftime("%Y-%m-%d %H:%M:%S"))
        self.assertEqual(ic.otomatik_tur(calistir=lambda k: cagrilan.append(k)), [])
        self.assertEqual(cagrilan, ["yargitay"])

    def test_surerken_ikinci_istek_atlanir(self):
        ic.IS["yargitay"] = {"durum": "guncelleniyor"}
        self.assertFalse(ic.guncelle("yargitay"))


class OfisSunucu(Temel):
    def setUp(self):
        super().setUp()
        self.hazirla()
        self.s = ic.sunucu_kur("127.0.0.1", 0, token="gizli")
        self.port = self.s.server_address[1]
        threading.Thread(target=self.s.serve_forever, daemon=True).start()

    def tearDown(self):
        self.s.shutdown()
        ic._tv_unut("ofis")
        super().tearDown()

    def cagir(self, yontem, yol, govde=None, token="gizli"):
        r = urllib.request.Request(f"http://127.0.0.1:{self.port}{yol}", data=None if govde is None else json.dumps(govde).encode(), method=yontem, headers={"Authorization": f"Bearer {token}"} if token else {})
        try:
            with urllib.request.urlopen(r) as y:
                return y.status, json.load(y)
        except urllib.error.HTTPError as e:
            try:
                return e.code, json.load(e)
            finally:
                e.close()

    def test_karar_ekleme_arsivleme_ve_kaynaklar_uclari(self):
        g = {"metin": KUNYELER[0][0], "kim": "ayse@example.test", "dosyaNo": "K-1"}
        self.assertEqual(self.cagir("POST", "/karar?onizle=1", g, token=None)[0], 401)
        kod, on = self.cagir("POST", "/karar?onizle=1", g)
        self.assertEqual((kod, on["onizleme"]["kunye"]["karar"]), (200, "2024/567"))
        self.assertEqual(self.cagir("POST", "/karar", g)[1]["id"], "ofis:1")
        self.assertEqual(self.cagir("POST", "/karar", g)[0], 409)
        self.assertEqual(self.cagir("GET", "/ara?q=davac%C4%B1%20vekili")[1]["sonuclar"][0]["kaynak"], "ofis")
        l = {k["kaynak"]: k for k in self.cagir("GET", "/kaynaklar")[1]["kaynaklar"]}
        self.assertEqual((l["ofis"]["karar"], l["ofis"]["guncellenebilir"], l["yargitay"]["guncellenebilir"]), (1, False, True))
        self.assertEqual(self.cagir("GET", "/kaynaklar", token="yanlis")[0], 401)
        self.assertEqual(self.cagir("POST", "/karar/ofis:1/arsivle", {"kim": "mehmet@example.test"})[0], 200)
        self.assertEqual(self.cagir("GET", "/ara?q=davac%C4%B1%20vekili")[1]["sonuclar"], [])
        self.assertEqual(self.cagir("POST", "/karar/ofis:7/arsivle", {})[0], 404)

    def test_ofis_icin_indir_kaldir_guncelle_reddedilir(self):
        self.cagir("POST", "/karar", {"metin": KUNYELER[0][0], "kim": "a"})
        self.assertEqual(self.cagir("POST", "/indir", {"kaynak": "ofis"})[0], 400)
        self.assertEqual(self.cagir("POST", "/kaldir", {"kaynak": "ofis"})[0], 404)
        self.assertTrue(os.path.exists(ic.paket_yolu("ofis")))
        self.assertEqual(self.cagir("POST", "/guncelle?kaynak=ofis", {})[1], {"kod": "guncellenemez"})
        self.assertEqual(self.cagir("POST", "/guncelle?kaynak=danistay", {})[0], 400)


if __name__ == "__main__":
    unittest.main()

