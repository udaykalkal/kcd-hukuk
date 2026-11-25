import { describe, expect, it } from "vitest";
import { ciftleriBul } from "../../alan/aktarim/cift";
import { olasiCiftler } from "../../alan/muvekkil/sorgular";
import { sahteDepo, type Satir } from "../../alan/dosya/sahteDepo";
import { TUR } from "../../sema/tur";
import { kos, tablo } from "./sahteOfis.test";

/** Four müvekkil that look alike in pairs, and rows that carry only a typed name. */
const MUV = [
  { "KCD NO": "M-0001", "AD / UNVAN": "Huriye Özge Uslu" },
  { "KCD NO": "M-0002", "AD / UNVAN": "ÖZGE USLU" },
  { "KCD NO": "M-0003", "AD / UNVAN": "Ali Veli" },
  { "KCD NO": "M-0004", "AD / UNVAN": "ALİ VELİ" },
  { "KCD NO": "M-0005", "AD / UNVAN": "Başka Biri" },
];
const DAVA = [
  { "KCD NO": "D-0001", "MÜVEKKİL": "Özge" },
  { "KCD NO": "D-0002", "MÜVEKKİL": "Özge" },
  { "KCD NO": "D-0003", "MÜVEKKİL": "Ali Veli" },
  { "KCD NO": "D-0004", "MÜVEKKİL": "Başka Biri" },
];

describe("the import's pair list and the Müvekkil birleştir list are one function", () => {
  const r = kos([tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, MUV), tablo("dosya", "DAVALAR", TUR.dava, DAVA)]);
  const ithal = r.rapor.olasiCiftMuvekkiller.map((c) => c.muvekkiller.join("|")).sort();

  it("the import finds the name pair and the pair a typed name fitted (the name inside another, not only a prefix)", () => {
    expect(ithal).toEqual(["M-0001|M-0002", "M-0003|M-0004"]);
  });

  it("the same müvekkil and the same typed names give exactly the import's pairs, with the labels it counted", () => {
    const etiketler = (r.koleksiyonlar.dosyalar ?? []).flatMap((d) => (typeof d.muvekkilEtiketi === "string" && d.muvekkilEslesme === "yok" ? [d.muvekkilEtiketi] : []));
    const sayac = [...new Set(etiketler)].map((ad) => ({ ad, sayi: etiketler.filter((x) => x === ad).length }));
    const bulunan = ciftleriBul((r.koleksiyonlar.muvekkiller ?? []).map((m) => ({ id: m.id, ad: String(m.ad) })), sayac);
    expect(bulunan.map((c) => `${c.a.id}|${c.b.id}`).sort()).toEqual(ithal);
    for (const c of r.rapor.olasiCiftMuvekkiller) {
      const b = bulunan.find((x) => x.a.id === c.muvekkiller[0] && x.b.id === c.muvekkiller[1]);
      expect(b?.etiketler.sort((p, q) => p.ad.localeCompare(q.ad))).toEqual([...c.etiketler].sort((p, q) => p.ad.localeCompare(q.ad)));
    }
  });

  it("the program's list has the same pairs for the same data, each with its reason, strongest first", () => {
    const muvekkil: Satir[] = MUV.map((m) => ({ kayit: m["KCD NO"], ad: m["AD / UNVAN"], durum: "Aktif", tur: "Gerçek kişi", buro: "KCD" }));
    const depo = sahteDepo({ muvekkil, dava: [], icra: [] });
    const liste = olasiCiftler(depo, { etiketler: [{ ad: "Özge", sayi: 2 }, { ad: "Ali Veli", sayi: 1 }] });
    expect(liste.map((c) => c.anahtar).sort()).toEqual(ithal);
    // "aynı ad" ranks before a pair known only from a typed name
    expect(liste[0]?.anahtar).toBe("M-0003|M-0004");
    expect(liste.find((c) => c.anahtar === "M-0001|M-0002")?.nedenler[0]).toMatch(/^tablolarda yazılan ad ikisine de uyuyor: “Özge”/);
  });
});
