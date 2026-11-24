#!/usr/bin/env python3
"""Ölçüm betiği (test değil): yapay bir paket kurar, iki motoru (FTS5, tantivy) karşılaştırır.

Kullanım: venv/bin/python olcum.py [N] [--tut]      (N: karar sayısı, varsayılan 300000)
Yapay karar: Zipf dağılımlı kelime havuzundan, hukuk metnine benzer cümleler. Yazdırılanlar: kurulum süresi, disk boyu, beş sorgunun
soğuk (süreç içi her önbellek temiz, işletim sistemi önbelleği sıcak) ve sıcak (5 tekrarın ortancası) gecikmesi.
Not: işletim sistemi disk önbelleği temizlenmez; gerçek soğuk disk (yavaş ağ diski) için VM'de `sync; echo 3 > /proc/sys/vm/drop_caches`.
"""
import os, random, shutil, statistics, sys, tempfile, time

import pyarrow as pa
import pyarrow.parquet as pq

import ictihat as ic

GERCEK = ("kira bedel bedelinin tespit tespiti kiracı kiralayan tahliye işçi işveren kıdem tazminatı ihbar haksız fesih iş kazası maluliyet "
          "miras mirasçı ortaklığı tapu tescil ihtiyati tedbir kararı temyiz istinaf bozma onama davacı davalı vekil yargılama gideri vekalet ücreti "
          "bilirkişi raporu delil tanık beyanı zamanaşımı faiz icra takip itiraz iptal borçlu alacaklı sözleşme feshi ceza cezası sanık "
          "suç hapis hükmün açıklanması geri bırakılması kasten taksirle yaralama tehdit hakaret dolandırıcılık hırsızlık idari işlem iptali "
          "vergi ziynet eşya boşanma nafaka velayet manevi maddi tazminat trafik kazası sigorta rücu ticari defter ihtar noter tebligat").split()
SES, SESSIZ = "aeıioöuü", "bcçdfgğhjklmnprsştvyz"
SORGULAR = ["kira bedelinin tespiti", "iş kazası tazminat", '"haksız fesih"', "ihtiyati tedbir kararı", "miras ortaklığı tapu"]
IFADELER = ["haksız fesih nedeniyle", "ihtiyati tedbir kararı verilmesi", "kıdem tazminatı ve ihbar tazminatı", "kira bedelinin tespiti istemi"]
MAHKEMELER = ["1. Hukuk Dairesi", "3. Hukuk Dairesi", "9. Hukuk Dairesi", "13. Hukuk Dairesi", "9. Ceza Dairesi", "Hukuk Genel Kurulu"]


def uydur(r):
    return "".join(r.choice(SESSIZ) + r.choice(SES) + (r.choice(SESSIZ) if r.random() < 0.5 else "") for _ in range(r.randint(2, 4)))


def parquet_uret(yol, n, tohum=1, satir_grubu=5000):
    """n kararlık parquet. Kelime havuzu 40.000: gerçek hukuk kelimeleri en sık kısımda, gerisi uydurma (Zipf: ağırlık 1/sıra)."""
    r = random.Random(tohum)
    havuz = GERCEK[:]
    r.shuffle(havuz)
    havuz = havuz[:60] + [uydur(r) for _ in range(40_000)]
    for w, sira in zip(GERCEK, r.sample(range(400), len(GERCEK))):  # gerçek kelimeler en sık 400 sıraya dağılsın
        havuz[sira] = w
    cum, t = [], 0.0
    for s in range(len(havuz)):
        t += 1.0 / (s + 1)
        cum.append(t)
    yazici = None
    for bas in range(0, n, satir_grubu):
        m = min(satir_grubu, n - bas)
        satirlar = {k: [] for k in ("id", "court", "esas_no", "karar_no", "karar_tarihi", "year", "text")}
        for i in range(bas, bas + m):
            kel = r.choices(havuz, cum_weights=cum, k=r.randint(60, 180))
            if r.random() < 0.03:
                kel.insert(r.randint(0, len(kel)), r.choice(IFADELER))
            satirlar["id"].append(f"yargitay:{i + 1}")
            satirlar["court"].append(r.choice(MAHKEMELER))
            satirlar["esas_no"].append(f"{2010 + i % 15}/{i}")
            satirlar["karar_no"].append(f"{2011 + i % 15}/{i}")
            satirlar["karar_tarihi"].append("2020-01-01")
            satirlar["year"].append(2000 + i % 26)
            satirlar["text"].append(" ".join(kel).capitalize() + ".")
        tab = pa.table({**satirlar, "year": pa.array(satirlar["year"], pa.int16())})
        if yazici is None:
            yazici = pq.ParquetWriter(yol, tab.schema)
        yazici.write_table(tab)
    yazici.close()


def boyut(yol):
    if os.path.isdir(yol):
        return ic._klasor_boyu(yol)
    return sum(os.path.getsize(yol + e) for e in ("", "-wal", "-shm") if os.path.exists(yol + e))


def olc(f):
    t = time.time()
    r = f()
    return time.time() - t, r


def kur(klasor, parquet, motor):
    ic.KLASOR = klasor
    ic.IS.clear()
    ic.MOTOR = motor
    s, _ = olc(lambda: (ic.parquet_isle("yargitay", parquet), ic.paketi_tamamla("yargitay")))
    return s


def gecikmeler(motor):
    """Her sorgu için (soğuk, sıcak ortanca) saniye. Soğuk: tüm süreç içi önbellekler (açık dizin, ön ek listeleri) boşaltıldıktan sonraki ilk çağrı."""
    cikti = []
    ic._tv_unut("yargitay")
    for q in SORGULAR:
        soguk, r = olc(lambda: ic.ara(q, motor=motor, limit=10))
        sicak = statistics.median(olc(lambda: ic.ara(q, motor=motor, limit=10))[0] for _ in range(5))
        cikti.append((q, soguk, sicak, len(r["sonuclar"]), [x["kimlik"] for x in r["sonuclar"]]))
    return cikti


def main():
    n = int([a for a in sys.argv[1:] if a.isdigit()][0]) if any(a.isdigit() for a in sys.argv[1:]) else 300_000
    kok = tempfile.mkdtemp(prefix="olcum-")
    try:
        yol = os.path.join(kok, "kaynak", "yargitay", "x.parquet")
        os.makedirs(os.path.dirname(yol))
        s, _ = olc(lambda: parquet_uret(yol, n))
        print(f"yapay veri: {n:,} karar, parquet {os.path.getsize(yol) / 1e6:,.0f} MB, üretim {s:,.0f} sn")

        a = os.path.join(kok, "fts5")
        s_fts = kur(a, yol, "fts5")
        b_fts = boyut(ic.paket_yolu("yargitay"))
        print(f"FTS5   kurulum {s_fts:7.1f} sn ({n / s_fts:,.0f} karar/sn)  disk {b_fts / 1e6:,.0f} MB")
        g_fts = gecikmeler("fts5")

        b = os.path.join(kok, "tantivy")
        s_tv = kur(b, yol, "tantivy")
        b_db = boyut(ic.paket_yolu("yargitay"))
        b_tv = boyut(ic._tv_yol("yargitay"))
        print(f"Tantivy kurulum {s_tv:6.1f} sn ({n / s_tv:,.0f} karar/sn)  disk {b_db / 1e6:,.0f} MB SQLite (künye+metin) + {b_tv / 1e6:,.0f} MB dizin = {(b_db + b_tv) / 1e6:,.0f} MB")
        g_tv = gecikmeler("tantivy")

        # yeniden dizinleme: FTS5 paketinden, tantivy dizinini sonradan kurar
        ic.KLASOR = a
        ic.IS.clear()
        s_yd, _ = olc(lambda: ic.yeniden_dizinle("yargitay", cikti=lambda m: None))
        print(f"yeniden-dizinle (mevcut FTS5 paketinden) {s_yd:6.1f} sn ({n / s_yd:,.0f} karar/sn)  dizin {boyut(ic._tv_yol('yargitay')) / 1e6:,.0f} MB")
        print(f"\n{'sorgu':26} | FTS5 soğuk  sıcak | Tantivy soğuk  sıcak | ilk 10 ortak | ilk 3 aynı küme")
        for x, y in zip(g_fts, g_tv):
            print(f"{x[0]:26} | {x[1]:8.3f} {x[2]:7.3f} | {y[1]:10.3f} {y[2]:7.3f} | {len(set(x[4]) & set(y[4])):>6}/10   | {'evet' if set(x[4][:3]) == set(y[4][:3]) else 'hayır'}")
    finally:
        if "--tut" in sys.argv:
            print("klasör:", kok)
        else:
            shutil.rmtree(kok, ignore_errors=True)


if __name__ == "__main__":
    main()
