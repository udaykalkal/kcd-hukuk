# Platform lane 2.22: R-8, R-9, R-44.
# Run: cd hizmet/ictihat && python3 -m unittest test_platform_ictihat -v
# pyarrow is not needed: a stand-in for the Parquet reader is put into sys.modules when the real one is missing.
import http.client, json, os, shutil, sys, tempfile, threading, types, unittest

import ictihat as ic

try:
    import pyarrow.parquet  # noqa: F401
    GERCEK = True
except ImportError:
    GERCEK = False


class SahteParquet:
    """A file is a list of row groups; a row group is a list of (id, court, esas, karar, tarih, yil, text)."""
    dosyalar = {}

    def __init__(self, yol):
        self.g = SahteParquet.dosyalar[yol]
        self.num_row_groups = len(self.g)

    def read_row_group(self, g, columns):
        satir = self.g[g]
        sozluk = {c: [r[i] for r in satir] for i, c in enumerate(["id", "court", "esas_no", "karar_no", "karar_tarihi", "year", "text"])}
        return types.SimpleNamespace(to_pydict=lambda: sozluk)


def _sahte_kur():
    pa = types.ModuleType("pyarrow")
    pq = types.ModuleType("pyarrow.parquet")
    pq.ParquetFile = SahteParquet
    pa.parquet = pq
    sys.modules["pyarrow"], sys.modules["pyarrow.parquet"] = pa, pq


def dosya(ad, *satirlar):
    yol = f"/sahte/{ad}"
    SahteParquet.dosyalar[yol] = [list(satirlar)]
    return yol


def karar(kimlik, metin="kira bedelinin tespiti davasi"):
    return (kimlik, "3. Hukuk Dairesi", "2024/7", "2025/9", "2025-03-01", 2025, metin)


class Temel(unittest.TestCase):
    def setUp(self):
        if not GERCEK:
            _sahte_kur()
        self.kok = tempfile.mkdtemp()
        ic.KLASOR = os.path.join(self.kok, "veri")
        ic.IS.clear()

    def tearDown(self):
        shutil.rmtree(self.kok, ignore_errors=True)


class R8(Temel):
    def test_R8_duplicate_external_id_does_not_stop_the_next_import(self):
        """R-8: file A adds a judgment, file B repeats its external id, file C is new: C must import (two searchable judgments)."""
        if GERCEK:
            self.skipTest("the stand-in reader is used on purpose")
        ic.parquet_isle("yargitay", dosya("a.parquet", karar("yargitay:1")))
        ic.parquet_isle("yargitay", dosya("b.parquet", karar("yargitay:1")))  # the same external id again
        try:
            sayi = ic.parquet_isle("yargitay", dosya("c.parquet", karar("yargitay:2", "kiracinin tahliyesi")))
        except Exception as e:  # noqa: BLE001
            self.fail(f"the third file could not be imported: {type(e).__name__}: {e}")
        self.assertEqual(sayi, 1)
        d = ic._ac("yargitay")
        self.assertEqual(d.execute("SELECT COUNT(*) FROM belge").fetchone()[0], 2)
        self.assertEqual(d.execute("SELECT COUNT(*) FROM metin").fetchone()[0], 2, "a text row was written for a judgment that has no metadata row")

    def test_R8_second_file_reports_only_what_was_added(self):
        if GERCEK:
            self.skipTest("the stand-in reader is used on purpose")
        ic.parquet_isle("yargitay", dosya("a.parquet", karar("yargitay:1")))
        eklenen = ic.parquet_isle("yargitay", dosya("b.parquet", karar("yargitay:1")))
        self.assertEqual(eklenen, 0, "the repeated external id was reported as an addition")

    def test_R8_corrected_file_under_the_same_name_is_not_skipped(self):
        if GERCEK:
            self.skipTest("the stand-in reader is used on purpose")
        ic.parquet_isle("yargitay", dosya("kitap/ayni.parquet", karar("yargitay:1", "ilk metin")))
        yeni = ic.parquet_isle("yargitay", dosya("baska/ayni.parquet", karar("yargitay:9", "duzeltilmis metin")))
        self.assertEqual(yeni, 1, "a different file with the same basename was skipped without being read")


class R9(Temel):
    def test_R9_a_failed_index_is_not_the_same_answer_as_no_relevant_decision(self):
        """R-9: one source's index throws; the answer must differ from an honest empty search."""
        if GERCEK:
            self.skipTest("the stand-in reader is used on purpose")
        ic.parquet_isle("yargitay", dosya("a.parquet", karar("yargitay:1", "kira bedelinin tespiti")))
        ic.paketi_tamamla("yargitay")
        saglam = ic.ara("zzzyoksozcuk", ["yargitay"])  # healthy source, no hit
        d = ic._ac("yargitay")
        d.execute("DROP TABLE ara")  # the FTS table is gone: `_ara_fts` hits OperationalError
        d.commit()
        d.close()
        bozuk = ic.ara("zzzyoksozcuk", ["yargitay"])
        self.assertNotEqual(bozuk, saglam, "a source that failed answers exactly like a source with nothing relevant")
        # the shape the page reads: `basarisiz` lists the sources that did not answer
        self.assertEqual(saglam["basarisiz"], [])
        self.assertEqual(bozuk["basarisiz"], ["yargitay"])
        self.assertEqual(bozuk["aranan"], ["yargitay"])

    def test_R9_the_server_answers_503_when_every_source_failed_and_200_when_one_answered(self):
        if GERCEK:
            self.skipTest("the stand-in reader is used on purpose")
        ic.parquet_isle("yargitay", dosya("a.parquet", karar("yargitay:1", "kira bedelinin tespiti")))
        ic.paketi_tamamla("yargitay")
        ic.parquet_isle("danistay", dosya("b.parquet", karar("danistay:1", "vergi cezasinin iptali")))
        ic.paketi_tamamla("danistay")
        s = ic.sunucu_kur("127.0.0.1", 0, token="gizli")
        port = s.server_address[1]
        threading.Thread(target=s.serve_forever, daemon=True).start()
        try:
            def al(yol):
                c = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
                c.request("GET", yol, headers={"Authorization": "Bearer gizli"})
                r = c.getresponse()
                g = json.loads(r.read())
                c.close()
                return r.status, g

            durum, g = al("/ara?q=zzzyoksoz")
            self.assertEqual((durum, g["basarisiz"]), (200, []))
            for k in ("yargitay", "danistay"):
                d = ic._ac(k)
                d.execute("DROP TABLE ara")
                d.commit()
                d.close()
                if k == "yargitay":
                    # one of two failed: still an answer, and the failure is named
                    durum, g = al("/ara?q=zzzyoksoz")
                    self.assertEqual((durum, g["basarisiz"]), (200, ["yargitay"]))
            durum, g = al("/ara?q=zzzyoksoz")
            self.assertEqual(durum, 503)
            self.assertEqual(g["kod"], "ictihat_kaynak_yok")
            self.assertEqual(sorted(g["basarisiz"]), ["danistay", "yargitay"])
        finally:
            s.shutdown()
            s.server_close()


class R44(unittest.TestCase):
    def setUp(self):
        self.kok = tempfile.mkdtemp()
        ic.KLASOR = os.path.join(self.kok, "veri")
        self.s = ic.sunucu_kur("127.0.0.1", 0, token="gizli")
        self.port = self.s.server_address[1]
        threading.Thread(target=self.s.serve_forever, daemon=True).start()

    def tearDown(self):
        self.s.shutdown()
        self.s.server_close()
        shutil.rmtree(self.kok, ignore_errors=True)

    def get(self, yol):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        c.request("GET", yol, headers={"Authorization": "Bearer gizli"})
        r = c.getresponse()
        r.read()
        c.close()
        return r.status

    def test_R44_atla_has_a_cap(self):
        self.assertEqual(self.get("/ara?q=kira&atla=100000000"), 400)

    def test_R44_atla_inside_the_cap_still_pages(self):
        self.assertEqual(self.get("/ara?q=kira&atla=30"), 200)


if __name__ == "__main__":
    unittest.main()
