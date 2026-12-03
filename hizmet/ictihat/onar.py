#!/usr/bin/env python3
"""R-8: bir paketin "künyesi olmayan metin" kalıntılarını bulur ve (yalnız KOPYA üzerinde) temizler.

Eski içe aktarma, zaten var olan bir kararın künyesini atlayıp yine de metin ve arama kaydı yazıyordu; sonraki dosya "UNIQUE metin.id"
ile düşüyordu. Bu betik o artıkları arar: `metin` satırı olup `belge` satırı olmayanlar ve arama dizininde (FTS5) karşılığı olanlar.

ÖNEMLİ: Bu betik makinedeki canlı pakete ÇALIŞTIRILMAZ. Sahibinin açık onayı olmadan ofis deposuna dokunulmaz. Önce deponun bir KOPYASI alınır,
kopya klasöre elle boş bir `KOPYA` dosyası konur, betik o klasöre yönlendirilir:

    python3 onar.py /yol/kopya --kaynak yargitay            # yalnız denetler, hiçbir şey yazmaz
    python3 onar.py /yol/kopya --kaynak yargitay --onar     # kopyayı onarır

`KOPYA` dosyası yoksa ya da klasör bu makinenin canlı klasörüyse betik hiçbir şey yapmaz.
"""
import argparse, os, sqlite3, sys, zlib

import ictihat as ic


def klasor_denetle(klasor):
    """Betiğin çalışabileceği klasör: bir KOPYA işareti olan ve canlı klasör olmayan. Hata metni ya da None."""
    gercek = os.path.realpath(klasor)
    if gercek == os.path.realpath(os.environ.get("KCD_ICTIHAT_KLASOR", os.path.join(os.path.dirname(os.path.abspath(ic.__file__)), "ictihat_veri"))):
        return "bu makinenin canlı klasörü: yalnız bir kopyada çalışır"
    if not os.path.isfile(os.path.join(gercek, "KOPYA")):
        return "klasörde KOPYA işareti yok: önce depoyu kopyalayın ve klasöre boş bir KOPYA dosyası koyun"
    return None


def denetle(d):
    """Salt okunur sayım: {"yetim_metin": [...], "yetim_ara": [...], "metinsiz_belge": n}."""
    yetim_metin = [r[0] for r in d.execute("SELECT id FROM metin WHERE id NOT IN (SELECT id FROM belge)")]
    yetim_ara = []
    if ic._fts_var(d):
        try:
            yetim_ara = [r[0] for r in d.execute("SELECT rowid FROM ara WHERE rowid NOT IN (SELECT id FROM belge)")]
        except sqlite3.Error:
            yetim_ara = []
    metinsiz = d.execute("SELECT COUNT(*) FROM belge WHERE id NOT IN (SELECT id FROM metin)").fetchone()[0]
    return {"yetim_metin": yetim_metin, "yetim_ara": yetim_ara, "metinsiz_belge": metinsiz}


def onar(d):
    """Künyesi olmayan metni ve (FTS5'te) karşılığı olan arama kaydını siler. Yalnız KOPYA üzerinde çağrılır. Silinen yetim sayısı döner."""
    sayi = 0
    fts = ic._fts_var(d)
    for kimlik in [r[0] for r in d.execute("SELECT id FROM metin WHERE id NOT IN (SELECT id FROM belge)")]:
        z = d.execute("SELECT z FROM metin WHERE id=?", (kimlik,)).fetchone()
        if fts and z and z[0]:
            # a contentless FTS5 table forgets a row only when it is given the text it was built from
            d.execute("INSERT INTO ara(ara, rowid, metin) VALUES('delete', ?, ?)", (kimlik, ic.katla(zlib.decompress(z[0]).decode("utf-8"))))
        d.execute("DELETE FROM metin WHERE id=?", (kimlik,))
        sayi += 1
    d.commit()
    return sayi


def main(argv=None):
    a = argparse.ArgumentParser(description="R-8: yetim metin artıklarını bul / onar (yalnız kopyada)")
    a.add_argument("klasor")
    a.add_argument("--kaynak", required=True)
    a.add_argument("--onar", action="store_true")
    s = a.parse_args(argv)
    hata = klasor_denetle(s.klasor)
    if hata:
        print(f"durdu: {hata}", file=sys.stderr)
        return 2
    ic.KLASOR = os.path.realpath(s.klasor)
    if not os.path.exists(ic.paket_yolu(s.kaynak)):
        print("durdu: bu kaynağın paketi kopyada yok", file=sys.stderr)
        return 2
    d = ic._ac(s.kaynak)
    try:
        r = denetle(d)
        print(f"künyesiz metin: {len(r['yetim_metin'])}; künyesiz arama kaydı: {len(r['yetim_ara'])}; metni olmayan künye: {r['metinsiz_belge']}")
        if s.onar:
            print(f"silinen künyesiz metin: {onar(d)}")
    finally:
        d.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
