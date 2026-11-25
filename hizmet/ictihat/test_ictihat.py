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
        for q in ("kira bedelinin tespiti", "kira"):
            a, b = ic.ara(q, motor="fts5"), ic.ara(q, motor="tantivy")
            # ön ekli kelimenin puanı FTS5'te tek terim, tantivy'de kelime başına: ilk ikinin sırası değişebilir, kümesi değişmez
            self.assertEqual({x["kimlik"] for x in a["sonuclar"][:2]}, {x["kimlik"] for x in b["sonuclar"][:2]}, q)
            self.assertEqual(a["sorgu"], b["sorgu"])
        self.assertEqual(self.kimlikler("kidem tazminati", motor="fts5"), self.kimlikler("kidem tazminati", motor="tantivy"))
        self.assertEqual(set(self.kimlikler("kira bedelinin tespiti", motor="tantivy", limit=2)), {"yargitay:9", "yargitay:10"})  # üç sözcüğün üçü de geçenler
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


if __name__ == "__main__":
    unittest.main()

