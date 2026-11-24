import json, os, shutil, tempfile, threading, time, unittest, urllib.error, urllib.request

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


if __name__ == "__main__":
    unittest.main()
