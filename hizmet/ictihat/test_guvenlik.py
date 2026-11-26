# Security audit (docs/devir/GUVENLIK-DENETIMI.md): R-10 token never printed, files private from the first byte; R-13 request limits.
# Run: cd hizmet/ictihat && python3 -m unittest test_guvenlik   (no pyarrow needed)
import http.client, json, os, stat, tempfile, threading, unittest

import ictihat as ic


class Gizlilik(unittest.TestCase):
    def setUp(self):
        self.kok = tempfile.mkdtemp()
        ic.KLASOR = os.path.join(self.kok, "veri")

    def test_baslangic_iletisi_anahtari_yazmaz(self):
        ic.Isleyici.token = "GIZLI-ANAHTAR-0123456789"
        for herkese in (True, False):
            ileti = ic.baslangic_iletisi(herkese, 8765)
            self.assertNotIn("GIZLI-ANAHTAR-0123456789", ileti)
            self.assertIn("8765", ileti)
            self.assertIn("ayar.json", ileti)

    def test_ayar_dosyasi_ilk_bayttan_ozel(self):
        t = ic.token_al()
        yol = os.path.join(ic.KLASOR, "ayar.json")
        self.assertEqual(stat.S_IMODE(os.stat(yol).st_mode), 0o600)
        self.assertEqual(ic.token_al(), t)  # read back, not regenerated


class Sinirlar(unittest.TestCase):
    def setUp(self):
        self.kok = tempfile.mkdtemp()
        ic.KLASOR = os.path.join(self.kok, "veri")
        self.s = ic.sunucu_kur("127.0.0.1", 0, token="gizli")
        self.port = self.s.server_address[1]
        threading.Thread(target=self.s.serve_forever, daemon=True).start()

    def tearDown(self):
        self.s.shutdown()
        self.s.server_close()

    def istek(self, yontem, yol, basliklar=None, govde=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        h = {"Authorization": "Bearer gizli"}
        h.update(basliklar or {})
        c.request(yontem, yol, body=govde, headers=h)
        r = c.getresponse()
        veri = r.read()
        c.close()
        return r.status, dict(r.getheaders()), veri

    def test_cok_buyuk_govde_okunmadan_reddedilir(self):
        d, _, _ = self.istek("POST", "/canli", {"Content-Length": "999999999"}, b"{}")
        self.assertEqual(d, 413)
        d, _, _ = self.istek("POST", "/canli", {"Content-Length": "-5"}, b"")
        self.assertIn(d, (400, 413))

    def test_gecersiz_yil_400(self):
        d, _, _ = self.istek("GET", "/ara?q=kira&yil_bas=abc")
        self.assertEqual(d, 400)
        d, _, _ = self.istek("GET", "/ara?q=kira&yil_son=1e9x")
        self.assertEqual(d, 400)

    def test_ascii_olmayan_yetki_basligi_401(self):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        c.request("GET", "/durum", headers={"Authorization": "Bearer gizlé"})
        r = c.getresponse()
        r.read()
        c.close()
        self.assertEqual(r.status, 401)

    def test_cors_acik_degil(self):
        _, b, _ = self.istek("GET", "/saglik")
        self.assertNotIn("Access-Control-Allow-Origin", b)
        d, b, _ = self.istek("OPTIONS", "/durum")
        self.assertNotIn("Access-Control-Allow-Origin", b)


if __name__ == "__main__":
    unittest.main()
