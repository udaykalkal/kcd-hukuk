import { describe, expect, it } from "vitest";
import { ayinSonGunu } from "../../cekirdek/donem";
import { ayHareketleri, ayaGore, dosyayaGore, esmmKesildiMi, muvekkileGore, maliOzet, masrafKayitNolari, kategoriyeGore, neviMetni, paraBirlestir, paraEsit, satirlar, sorumluyaGore, SORUMLUSUZ } from "./sorgular";
import type { AnlasmaGirdi, MaliGirdi, MaliSecenek, MasrafGirdi, Para, TahsilatGirdi, TaksitGirdi } from "./tip";

const th = (o: Partial<TahsilatGirdi>): TahsilatGirdi => ({ kayitNo: "T-0001", tarih: "2026-03-10", ay: "", muvekkilNo: "M-0001", muvekkil: "", dosyaNo: "", net: 100000, brut: null, kdv: null, stopaj: null, paraBirimi: "TRY", doviz: null, dovizBrut: null, esmm: "", durum: "Geçerli", sorumlu: "", aciklama: "", ...o });
const ms = (o: Partial<MasrafGirdi>): MasrafGirdi => ({ kayitNo: "X-0001", tarih: "2026-03-12", muvekkilNo: "M-0001", muvekkil: "", dosyaNo: "", nevi: "Harç", kategori: o.nevi ?? "Harç", aciklama: "", gelir: null, gider: 10000, durum: "", tahsil: "", sorumlu: "", ...o });
const an = (o: Partial<AnlasmaGirdi>): AnlasmaGirdi => ({ kayitNo: "A-0001", muvekkilNo: "M-0001", muvekkil: "", dosyaNo: "D-0001", tur: "dosya", tutar: 300000, paraBirimi: "TRY", durum: "Aktif", sorumlu: "", ...o });
const tk = (o: Partial<TaksitGirdi>): TaksitGirdi => ({ anlasma: "A-0001", no: "1", vade: "2026-12-01", tutar: 100000, durum: "Bekliyor", tahsilat: "", ...o });
const S: MaliSecenek = { simdi: "2026-11-25" };

/** An office with the awkward rows: foreign currency, refunded and cancelled payments, a masraf that is gelir, undated and AY-only rows, a row with no müvekkil. */
function ofis(): MaliGirdi {
  return {
    muvekkiller: [
      { no: "M-0001", ad: "Alfa Ltd", buro: ["İstanbul"], sorumlu: "AY" },
      { no: "M-0002", ad: "Beta AŞ", buro: ["Ankara"], sorumlu: "MK" },
      { no: "M-0003", ad: "Gama", buro: [], sorumlu: "" },
    ],
    dosyalar: [
      { no: "D-0001", muvekkilNo: "M-0001", kapali: false },
      { no: "D-0002", muvekkilNo: "M-0001", kapali: true },
      { no: "D-0003", muvekkilNo: "M-0002", kapali: false },
    ],
    tahsilatlar: [
      th({ kayitNo: "T-1", tarih: "2026-01-15", net: 500000, brut: 600000, kdv: 100000, stopaj: 0, esmm: "Evet" }),
      th({ kayitNo: "T-2", tarih: "2026-03-10", muvekkilNo: "M-0002", net: 250050, esmm: "Kesilmedi", sorumlu: "ZZ" }),
      th({ kayitNo: "T-3", tarih: "2026-03-20", muvekkilNo: "M-0002", paraBirimi: "USD", net: 3000000, doviz: 100000, dovizBrut: 120000 }),
      th({ kayitNo: "T-4", tarih: "2026-03-21", net: 999999, durum: "Silindi" }),
      th({ kayitNo: "T-5", tarih: "2026-03-22", net: 888888, durum: "İade" }),
      th({ kayitNo: "T-6", tarih: "2026-03-23", net: 777777, durum: "İptal" }),
      th({ kayitNo: "T-7", tarih: "", ay: "Şubat 2026", muvekkilNo: "", muvekkil: "Haksan", net: 1760000, esmm: "Kesilmedi" }),
      th({ kayitNo: "T-8", tarih: "", ay: "", muvekkilNo: "M-0003", net: 4200 }),
      th({ kayitNo: "T-9", tarih: "2025-03-05", net: 70000, esmm: "Kesildi" }),
      th({ kayitNo: "T-10", tarih: "2026-11-02", muvekkilNo: "", dosyaNo: "D-0003", net: 30000 }),
    ],
    anlasmalar: [an({}), an({ kayitNo: "A-0002", muvekkilNo: "M-0002", dosyaNo: "D-0003", tutar: 200000 }), an({ kayitNo: "A-0003", durum: "Silindi" })],
    taksitler: [
      tk({ no: "1", vade: "2026-10-01", tutar: 100000 }),
      tk({ no: "2", vade: "2026-11-30", tutar: 100000 }),
      tk({ no: "3", vade: "2027-01-01", tutar: 100000 }),
      tk({ anlasma: "A-0002", no: "1", vade: "2026-11-01", tutar: 50000, durum: "Ödendi" }),
      tk({ anlasma: "A-0002", no: "2", vade: "2026-11-24", tutar: 50000, tahsilat: "T-2" }),
      tk({ anlasma: "A-0002", no: "3", vade: "", tutar: 25000 }),
      tk({ anlasma: "A-0003", no: "1", vade: "2026-10-01", tutar: 999 }),
    ],
    masraflar: [
      ms({ kayitNo: "X-1", gider: 10000 }),
      ms({ kayitNo: "X-2", gider: null, gelir: 50000, nevi: "Avans", tarih: "2026-03-01" }),
      ms({ kayitNo: "X-3", muvekkilNo: "M-0002", gider: 7550, nevi: "harç ", tahsil: "Hayır" }),
      ms({ kayitNo: "X-4", muvekkilNo: "", gider: 3000, nevi: "", tarih: "" }),
      ms({ kayitNo: "X-5", gider: 99999, durum: "Silindi" }),
      ms({ kayitNo: "X-6", gider: 2000, nevi: "Noter", tarih: "2025-03-09", dosyaNo: "D-0001" }),
      ms({ kayitNo: "X-7", gider: 1000, gelir: 400, tarih: "2026-11-03", sorumlu: "AY" }),
    ],
  };
}
const TOP = (o: Para, k = "TRY") => o[k] ?? 0;

describe("ay cell", () => {
  it("knows the last day of a month, leap years included", () => {
    expect(ayinSonGunu("2026-02")).toBe("2026-02-28");
    expect(ayinSonGunu("2024-02")).toBe("2024-02-29");
    expect(ayinSonGunu("2026-12")).toBe("2026-12-31");
  });
  it("reads the e-SMM cell", () => {
    expect(esmmKesildiMi("Evet")).toBe(true);
    expect(esmmKesildiMi("Kesildi")).toBe(true);
    expect(esmmKesildiMi("Kesilmedi")).toBe(false);
    expect(esmmKesildiMi("")).toBe(false);
    expect(esmmKesildiMi("Hayır")).toBe(false);
  });
});

describe("para helpers", () => {
  it("never adds two currencies and treats zero as absent", () => {
    expect(paraBirlestir({ TRY: 100, USD: 5 }, { TRY: 50, EUR: 1 })).toEqual({ TRY: 150, USD: 5, EUR: 1 });
    expect(paraEsit({ TRY: 0 }, {})).toBe(true);
    expect(paraEsit({ TRY: 1 }, { USD: 1 })).toBe(false);
  });
});

describe("maliOzet: tahsilat", () => {
  const o = maliOzet(ofis(), S);
  it("counts valid rows only: silindi, iade and iptal are left out", () => {
    expect(o.sayilmayan).toBe(4);
    expect(o.tahsilat.adet).toBe(7);
  });
  it("net per currency: lira and dollar apart, the lira equivalent of the foreign row not added", () => {
    expect(TOP(o.tahsilat.net)).toBe(500000 + 250050 + 1760000 + 4200 + 70000 + 30000);
    expect(TOP(o.tahsilat.net, "USD")).toBe(100000);
    expect(Object.keys(o.tahsilat.net).sort()).toEqual(["TRY", "USD"]);
  });
  it("brüt falls back to the net when blank and uses the foreign brüt for a foreign row", () => {
    expect(TOP(o.tahsilat.brut)).toBe(600000 + 250050 + 1760000 + 4200 + 70000 + 30000);
    expect(TOP(o.tahsilat.brut, "USD")).toBe(120000);
  });
  it("kdv and stopaj read the lira columns", () => {
    expect(o.tahsilat.kdv).toEqual({ TRY: 100000 });
    expect(o.tahsilat.stopaj).toEqual({});
  });
  it("a foreign row with no döviz amount falls back to its lira net under TRY", () => {
    const g = ofis();
    const r = maliOzet({ ...g, tahsilatlar: [th({ paraBirimi: "EUR", net: 900, doviz: null })] }, S);
    expect(r.tahsilat.net).toEqual({ TRY: 900 });
  });
  it("an unknown currency stays its own bucket", () => {
    const r = maliOzet({ ...ofis(), tahsilatlar: [th({ paraBirimi: "XYZ", doviz: 5, net: 1 })] }, S);
    expect(r.tahsilat.net).toEqual({ XYZ: 5 });
  });
  it("a negative amount (a correction) subtracts", () => {
    const r = maliOzet({ ...ofis(), tahsilatlar: [th({ net: 1000 }), th({ kayitNo: "T-2", net: -400 })] }, S);
    expect(r.tahsilat.net).toEqual({ TRY: 600 });
  });
  it("e-SMM kesilmemiş counts valid rows not issued, with their net", () => {
    expect(o.esmmKesilmemis.adet).toBe(5);
    expect(TOP(o.esmmKesilmemis.tutar)).toBe(250050 + 1760000 + 4200 + 30000);
    expect(TOP(o.esmmKesilmemis.tutar, "USD")).toBe(100000);
  });
});

describe("maliOzet: dates", () => {
  it("rows with neither a day nor a month are tarihsiz: inside Tümü, outside a bounded period, never dropped", () => {
    const hepsi = maliOzet(ofis(), S);
    expect(hepsi.tarihsiz).toEqual({ tahsilatAdet: 1, tahsilat: { TRY: 4200 }, masrafAdet: 1, masrafGider: 3000 });
    expect(TOP(hepsi.tahsilat.net)).toBe(500000 + 250050 + 1760000 + 4200 + 70000 + 30000);
    const yil = maliOzet(ofis(), { ...S, bas: "2026-01-01", bit: "2026-12-31" });
    expect(yil.tarihsiz.tahsilatAdet).toBe(1);
    expect(TOP(yil.tahsilat.net)).toBe(500000 + 250050 + 1760000 + 30000);
  });
  it("an AY-only row counts in its month: Bu yıl, Bu ay, a two-date period", () => {
    const yil = maliOzet(ofis(), { ...S, bas: "2026-01-01", bit: "2026-12-31" });
    expect(TOP(yil.tahsilat.net)).toBeGreaterThanOrEqual(1760000);
    const subat = maliOzet(ofis(), { ...S, bas: "2026-02-01", bit: "2026-02-28" });
    expect(subat.tahsilat.adet).toBe(1);
    expect(TOP(subat.tahsilat.net)).toBe(1760000);
    const yarim = maliOzet(ofis(), { ...S, bas: "2026-02-10", bit: "2026-02-28" });
    expect(yarim.tahsilat.adet).toBe(0);
    const iki = maliOzet(ofis(), { ...S, bas: "2026-02-01", bit: "2026-03-31" });
    expect(iki.tahsilat.adet).toBe(3);
    const kasim = maliOzet(ofis(), { ...S, bas: "2026-11-01", bit: "2026-11-30" });
    expect(kasim.tahsilat.net).toEqual({ TRY: 30000 });
  });
  it("a period includes both its end days", () => {
    const r = maliOzet(ofis(), { ...S, bas: "2026-01-15", bit: "2026-01-15" });
    expect(r.tahsilat.adet).toBe(1);
  });
  it("the previous year is outside this year", () => {
    const r = maliOzet(ofis(), { ...S, bas: "2025-01-01", bit: "2025-12-31" });
    expect(r.tahsilat.net).toEqual({ TRY: 70000 });
    expect(r.masraf.gider).toBe(2000);
  });
});

describe("maliOzet: masraf", () => {
  const o = maliOzet(ofis(), S);
  it("gider and tahsil edilen are the ledger's two columns, silindi excluded", () => {
    expect(o.masraf.gider).toBe(10000 + 7550 + 3000 + 2000 + 1000);
    expect(o.masraf.tahsilEdilen).toBe(50000 + 400);
  });
  it("a row marked Hayır is an expense but not reflected to the client", () => {
    expect(o.masraf.yansitilan).toBe(o.masraf.gider - 7550);
  });
  it("alınacak is yansıtılan minus tahsil edilen and can be negative", () => {
    expect(o.masraf.alinacak).toBe(o.masraf.yansitilan - o.masraf.tahsilEdilen);
    expect(o.masraf.alinacak).toBeLessThan(0);
  });
  it("a masraf row that is gelir adds no gider", () => {
    const r = maliOzet({ ...ofis(), masraflar: [ms({ gider: null, gelir: 900 })] }, S);
    expect(r.masraf).toMatchObject({ gider: 0, tahsilEdilen: 900, adet: 1 });
  });
});

describe("maliOzet: taksit", () => {
  const o = maliOzet(ofis(), S);
  it("overdue: unpaid and past its day; paid (by durum or by link), removed anlaşma and no-date ones are not", () => {
    expect(o.taksit.vadesiGecen).toEqual({ adet: 1, tutar: { TRY: 100000 } });
  });
  it("bu ay: unpaid, due later this month, so the two cards do not overlap", () => {
    expect(o.taksit.buAy).toEqual({ adet: 1, tutar: { TRY: 100000 } });
  });
  it("açık: every unpaid instalment, the one without a date too", () => {
    expect(o.taksit.acik).toEqual({ adet: 4, tutar: { TRY: 325000 } });
  });
  it("the period does not cut instalments, the filters do", () => {
    const r = maliOzet(ofis(), { ...S, bas: "2020-01-01", bit: "2020-12-31" });
    expect(r.taksit.acik.adet).toBe(4);
    const b = maliOzet(ofis(), { ...S, buro: ["Ankara"] });
    expect(b.taksit.acik).toEqual({ adet: 1, tutar: { TRY: 25000 } });
  });
  it("an instalment in a foreign agreement keeps its currency", () => {
    const g = ofis();
    const r = maliOzet({ ...g, anlasmalar: [an({ paraBirimi: "USD" })], taksitler: [tk({})] }, S);
    expect(r.taksit.acik.tutar).toEqual({ USD: 100000 });
  });
});

describe("maliOzet: eşleşmemiş", () => {
  it("rows with no müvekkil number, the dosya's müvekkil taken when the row has a dosya", () => {
    const o = maliOzet(ofis(), S);
    expect(o.eslesmemis).toEqual({ adet: 1, tutar: { TRY: 1760000 }, masrafAdet: 1, masrafGider: 3000 });
  });
});

describe("filters", () => {
  it("büro: rows of the müvekkiller of that büro; rows with no müvekkil leave", () => {
    const o = maliOzet(ofis(), { ...S, buro: ["Ankara"] });
    expect(o.tahsilat.adet).toBe(3);
    expect(o.eslesmemis.adet).toBe(0);
  });
  it("sorumlu: the row's own column wins over its müvekkil's", () => {
    const o = maliOzet(ofis(), { ...S, sorumlu: ["ZZ"] });
    expect(o.tahsilat.adet).toBe(1);
    expect(TOP(o.tahsilat.net)).toBe(250050);
  });
  it("sorumlu falls back to the müvekkil's, and Sorumlusuz is a choice", () => {
    expect(maliOzet(ofis(), { ...S, sorumlu: ["AY"] }).masraf.adet).toBe(4);
    expect(maliOzet(ofis(), { ...S, sorumlu: [SORUMLUSUZ] }).eslesmemis.adet).toBe(1);
  });
  it("two filters together are an and", () => {
    const o = maliOzet(ofis(), { ...S, buro: ["Ankara"], sorumlu: ["MK"] });
    expect(o.tahsilat.adet).toBe(2);
  });
});

describe("muvekkileGore", () => {
  const r = muvekkileGore(ofis(), S);
  it("one row per müvekkil with a counted row or an open instalment, by name", () => {
    expect(r.satirlar.map((x) => x.ad)).toEqual(["Alfa Ltd.", "Beta A.Ş.", "Gama"]);
  });
  it("the Eşleşmemiş row carries the rows with no müvekkil", () => {
    expect(r.bos?.ad).toBe("Eşleşmemiş");
    expect(r.bos?.tahsilat).toEqual({ TRY: 1760000 });
    expect(r.bos?.masraf).toBe(3000);
  });
  it("a müvekkil's figures", () => {
    const a = r.satirlar.find((x) => x.anahtar === "M-0001");
    expect(a?.tahsilat).toEqual({ TRY: 500000 + 70000 });
    expect(a?.masraf).toBe(10000 + 2000 + 1000);
    expect(a?.tahsilEdilenMasraf).toBe(50400);
    expect(a?.bakiye).toBe(50400 - 13000);
    expect(a?.acikDosya).toBe(1);
    expect(a?.acikTaksit.adet).toBe(3);
    expect(a?.sonIslem).toBe("2026-11-03");
    expect(a?.buro).toEqual(["İstanbul"]);
  });
  it("sonIslem is all time and a month-only row gives its month", () => {
    const b = muvekkileGore(ofis(), { ...S, bas: "2026-01-01", bit: "2026-01-31" });
    expect(b.satirlar.find((x) => x.anahtar === "M-0001")?.sonIslem).toBe("2026-11-03");
    const f = muvekkileGore(ofis(), { ...S, bas: "2026-02-01", bit: "2026-02-28" });
    expect(f.bos?.sonIslem).toBe("2026-02");
  });
  it("the balance is the ledger's own: avans minus gider", () => {
    expect(r.toplam.bakiye).toBe(r.toplam.tahsilEdilenMasraf - r.toplam.masraf);
  });
  it("a müvekkil with no row in the period is not listed", () => {
    const b = muvekkileGore(ofis(), { ...S, bas: "2026-01-01", bit: "2026-01-31" });
    expect(b.satirlar.map((x) => x.anahtar)).not.toContain("M-0003");
  });
  it("the typed name is used for a number the müvekkil list does not know", () => {
    const g = { ...ofis(), tahsilatlar: [th({ muvekkilNo: "M-0099", muvekkil: "Eski Ad" })], masraflar: [], taksitler: [] };
    expect(muvekkileGore(g, S).satirlar[0]?.ad).toBe("Eski Ad");
  });
  it("two spellings of one number are one müvekkil", () => {
    const g = { ...ofis(), tahsilatlar: [th({ muvekkilNo: "m-0001" }), th({ kayitNo: "T-2", muvekkilNo: "M-0001" })], masraflar: [], taksitler: [] };
    expect(muvekkileGore(g, S).satirlar).toHaveLength(1);
  });
});

/** The totals of every table equal the cards of the same period and filters. */
describe("totals equal the cards", () => {
  const secenekler: MaliSecenek[] = [
    S,
    { ...S, bas: "2026-01-01", bit: "2026-12-31" },
    { ...S, bas: "2026-02-01", bit: "2026-03-31" },
    { ...S, bas: "2026-02-10", bit: "2026-03-15" },
    { ...S, buro: ["İstanbul"] },
    { ...S, sorumlu: ["AY", "MK"] },
    { ...S, bas: "2025-01-01", bit: "2025-12-31", buro: ["İstanbul"] },
  ];
  for (const [i, s] of secenekler.entries()) {
    for (const tur of ["muvekkil", "dosya", "sorumlu"] as const) {
      it(`${tur} view, case ${i}`, () => {
        const o = maliOzet(ofis(), s);
        const r = tur === "muvekkil" ? muvekkileGore(ofis(), s) : tur === "dosya" ? dosyayaGore(ofis(), s) : sorumluyaGore(ofis(), s);
        expect(paraEsit(r.toplam.tahsilat, o.tahsilat.net)).toBe(true);
        expect(r.toplam.tahsilatAdet).toBe(o.tahsilat.adet);
        expect(r.toplam.masraf).toBe(o.masraf.gider);
        expect(r.toplam.yansitilan).toBe(o.masraf.yansitilan);
        expect(r.toplam.tahsilEdilenMasraf).toBe(o.masraf.tahsilEdilen);
        expect(r.toplam.acikTaksit.adet).toBe(o.taksit.acik.adet);
        expect(paraEsit(r.toplam.acikTaksit.tutar, o.taksit.acik.tutar)).toBe(true);
      });
    }
    it(`aya göre months and tarihsiz add up to the card, case ${i}`, () => {
      const o = maliOzet(ofis(), s);
      const a = ayaGore(ofis(), s);
      const t = a.aylar.reduce((p, x) => paraBirlestir(p, x.tahsilat), {} as Para);
      const bos = !s.bas && !s.bit;
      expect(paraEsit(bos ? paraBirlestir(t, a.tarihsiz.tahsilat) : t, o.tahsilat.net)).toBe(true);
      expect(a.aylar.reduce((p, x) => p + x.masraf, 0) + (bos ? a.tarihsiz.masraf : 0)).toBe(o.masraf.gider);
    });
  }
  it("the Eşleşmemiş row equals the Eşleşmemiş card", () => {
    const o = maliOzet(ofis(), S);
    const r = muvekkileGore(ofis(), S);
    expect(r.bos?.tahsilat).toEqual(o.eslesmemis.tutar);
    expect(r.bos?.masraf).toBe(o.eslesmemis.masrafGider);
  });
  it("the ledger balance of each client equals the sheet's own formula", () => {
    const r = muvekkileGore({ ...ofis(), masraflar: ofis().masraflar.filter((m) => !/silindi/i.test(m.durum)) }, S);
    const a = r.satirlar.find((x) => x.anahtar === "M-0001");
    expect(a?.bakiye).toBe((a?.tahsilEdilenMasraf ?? 0) - (a?.masraf ?? 0));
  });
});

describe("ayaGore", () => {
  it("each month of the period, with the same month a year earlier", () => {
    const a = ayaGore(ofis(), { ...S, bas: "2026-01-01", bit: "2026-03-31" });
    expect(a.aylar.map((x) => x.ay)).toEqual(["2026-01", "2026-02", "2026-03"]);
    expect(a.aylar[0]?.tahsilat).toEqual({ TRY: 500000 });
    expect(a.aylar[1]?.tahsilat).toEqual({ TRY: 1760000 });
    expect(a.aylar[2]?.tahsilat).toEqual({ TRY: 250050, USD: 100000 });
    expect(a.aylar[2]?.onceki.tahsilat).toEqual({ TRY: 70000 });
    expect(a.aylar[2]?.onceki.masraf).toBe(2000);
    expect(a.aylar[2]?.masraf).toBe(10000 + 7550);
  });
  it("an AY-only row is in its month's bar, not in tarihsiz", () => {
    const a = ayaGore(ofis(), { ...S, bas: "2026-02-01", bit: "2026-02-28" });
    expect(a.aylar).toHaveLength(1);
    expect(a.aylar[0]?.tahsilat).toEqual({ TRY: 1760000 });
  });
  it("Tümü runs from the first dated month to today's month, undated rows apart", () => {
    const a = ayaGore(ofis(), S);
    expect(a.aylar[0]?.ay).toBe("2025-03");
    expect(a.aylar[a.aylar.length - 1]?.ay).toBe("2026-11");
    expect(a.tarihsiz).toEqual({ tahsilat: { TRY: 4200 }, masraf: 3000 });
  });
  it("no rows and no period give no months", () => {
    expect(ayaGore({ ...ofis(), tahsilatlar: [], masraflar: [] }, S).aylar).toEqual([]);
  });
  it("a month without rows is a zero month", () => {
    const a = ayaGore(ofis(), { ...S, bas: "2026-04-01", bit: "2026-05-31" });
    expect(a.aylar.map((x) => x.tahsilat)).toEqual([{}, {}]);
  });
});

describe("kategoriyeGore, sorumluyaGore, dosyayaGore", () => {
  it("kategori is folded and the rows without one are named", () => {
    const n = kategoriyeGore(ofis(), S);
    expect(n.satirlar.find((x) => x.kategori === "Harç")?.gider).toBe(10000 + 7550 + 1000);
    expect(n.satirlar.find((x) => x.kategori === "Kategorisiz")?.gider).toBe(3000);
    expect(n.toplam).toBe(maliOzet(ofis(), S).masraf.gider);
    expect(n.satirlar[0]?.gider).toBeGreaterThanOrEqual(n.satirlar[1]?.gider ?? 0);
  });
  it("with no KATEGORİ filled anywhere the answer is empty, so the chart is not drawn (the free NEVİ text is not a category)", () => {
    const g = ofis();
    const bos: MaliGirdi = { ...g, masraflar: g.masraflar.map((m) => ({ ...m, kategori: "" })) };
    expect(kategoriyeGore(bos, S)).toEqual({ satirlar: [], toplam: 0 });
  });
  it("sorumlu groups use the row's own sorumlu, else the müvekkil's, else Sorumlusuz", () => {
    const r = sorumluyaGore(ofis(), S);
    expect(r.satirlar.map((x) => x.ad)).toEqual(["AY", "MK", "ZZ"]);
    expect(r.bos?.ad).toBe(SORUMLUSUZ);
  });
  it("dosya groups: rows without a dosya are Dosyasız", () => {
    const r = dosyayaGore(ofis(), S);
    expect(r.bos?.ad).toBe("Dosyasız");
    const d = r.satirlar.find((x) => x.anahtar === "D-0001");
    expect(d?.masraf).toBe(2000);
    expect(d?.altAd).toBe("Alfa Ltd.");
  });
});

describe("satirlar: the rows behind a figure", () => {
  const o = maliOzet(ofis(), S);
  const toplam = (l: { tutar: number; kod: string; tur: string }[], tur?: string): Para => {
    const p: Para = {};
    for (const x of l) if (!tur || x.tur === tur) p[x.kod] = (p[x.kod] ?? 0) + x.tutar;
    return p;
  };
  it("tahsilat, brüt, kdv add up to their cards", () => {
    expect(paraEsit(toplam(satirlar(ofis(), S, { hedef: "tahsilat" })), o.tahsilat.net)).toBe(true);
    expect(paraEsit(toplam(satirlar(ofis(), S, { hedef: "brut" })), o.tahsilat.brut)).toBe(true);
    expect(paraEsit(toplam(satirlar(ofis(), S, { hedef: "kdv" })), o.tahsilat.kdv)).toBe(true);
  });
  it("gider, yansıtılan, tahsil edilen add up to their cards", () => {
    expect(TOP(toplam(satirlar(ofis(), S, { hedef: "gider" })))).toBe(o.masraf.gider);
    expect(TOP(toplam(satirlar(ofis(), S, { hedef: "yansitilan" })))).toBe(o.masraf.yansitilan);
    expect(TOP(toplam(satirlar(ofis(), S, { hedef: "tahsilEdilen" })))).toBe(o.masraf.tahsilEdilen);
  });
  it("taksit rows add up to the three instalment cards", () => {
    expect(paraEsit(toplam(satirlar(ofis(), S, { hedef: "taksitGecen" })), o.taksit.vadesiGecen.tutar)).toBe(true);
    expect(paraEsit(toplam(satirlar(ofis(), S, { hedef: "taksitBuAy" })), o.taksit.buAy.tutar)).toBe(true);
    expect(paraEsit(toplam(satirlar(ofis(), S, { hedef: "taksitAcik" })), o.taksit.acik.tutar)).toBe(true);
  });
  it("eşleşmemiş, e-SMM and tarihsiz rows add up too", () => {
    const e = satirlar(ofis(), S, { hedef: "eslesmemis" });
    expect(paraEsit(toplam(e, "Tahsilat"), o.eslesmemis.tutar)).toBe(true);
    expect(TOP(toplam(e, "Masraf"))).toBe(o.eslesmemis.masrafGider);
    expect(satirlar(ofis(), S, { hedef: "esmmKesilmemis" })).toHaveLength(o.esmmKesilmemis.adet);
    const t = satirlar(ofis(), S, { hedef: "tarihsiz" });
    expect(TOP(toplam(t, "Tahsilat"))).toBe(TOP(o.tarihsiz.tahsilat));
    expect(TOP(toplam(t, "Masraf"))).toBe(o.tarihsiz.masrafGider);
  });
  it("the listed-but-not-counted rows are marked", () => {
    const l = satirlar(ofis(), S, { hedef: "sayilmayan" });
    expect(l).toHaveLength(o.sayilmayan);
    expect(l.every((x) => x.sayilmaz)).toBe(true);
  });
  it("the cuts narrow a figure: müvekkil, ay, dosya, nevi, sorumlu", () => {
    expect(satirlar(ofis(), S, { hedef: "tahsilat", muvekkil: "M-0002" })).toHaveLength(3);
    expect(satirlar(ofis(), S, { hedef: "tahsilat", muvekkil: "" }).map((x) => x.kayitNo)).toEqual(["T-7"]);
    expect(satirlar(ofis(), S, { hedef: "tahsilat", ay: "2026-02" }).map((x) => x.kayitNo)).toEqual(["T-7"]);
    expect(satirlar(ofis(), S, { hedef: "gider", dosya: "D-0001" }).map((x) => x.kayitNo)).toEqual(["X-6"]);
    expect(satirlar(ofis(), S, { hedef: "gider", kategori: "harç" })).toHaveLength(3);
    expect(satirlar(ofis(), S, { hedef: "gider", kategori: "Kategorisiz" })).toHaveLength(1);
    expect(satirlar(ofis(), S, { hedef: "tahsilat", sorumlu: "ZZ" }).map((x) => x.kayitNo)).toEqual(["T-2"]);
  });
  it("a cell of the müvekkil table opens exactly its rows", () => {
    const r = muvekkileGore(ofis(), S).satirlar.find((x) => x.anahtar === "M-0001");
    const l = satirlar(ofis(), S, { hedef: "tahsilat", muvekkil: "M-0001" });
    expect(paraEsit(toplam(l), r?.tahsilat ?? {})).toBe(true);
  });
  it("a month-only row shows its month and no day", () => {
    const l = satirlar(ofis(), S, { hedef: "tahsilat", ay: "2026-02" });
    expect(l[0]).toMatchObject({ tarih: "", ay: "2026-02" });
  });
  it("rows come newest first", () => {
    const l = satirlar(ofis(), S, { hedef: "tahsilat" });
    expect(l[0]?.kayitNo).toBe("T-10");
  });
});

describe("neviMetni", () => {
  it("keeps a real description and drops the English words of the old ledger", () => {
    expect(neviMetni(" Harç ")).toBe("Harç");
    expect(neviMetni("Expense")).toBe("");
    expect(neviMetni("expenses")).toBe("");
    expect(neviMetni("Ankara 5. İş Mahkemesi 2024/12 E.")).toBe("Ankara 5. İş Mahkemesi 2024/12 E.");
  });
  it("the rows behind a figure do not carry the English word", () => {
    const g = ofis();
    const l = satirlar({ ...g, masraflar: g.masraflar.map((m) => ({ ...m, nevi: "Expense", aciklama: "Posta" })) }, S, { hedef: "gider" });
    expect(l.length).toBeGreaterThan(0);
    for (const r of l) expect(r.aciklama).toBe("Posta");
  });

  it("a client name typed in capitals is shown as a name (display only)", () => {
    const g = ofis();
    const y: MaliGirdi = { ...g, muvekkiller: [...g.muvekkiller, { no: "M-0009", ad: "TAVSAN TAVUKÇULUK", buro: [], sorumlu: "" }], tahsilatlar: [th({ kayitNo: "T-99", muvekkilNo: "M-0009" })] };
    const adlar = muvekkileGore(y, S).satirlar.map((x) => x.ad);
    expect(adlar.some((a) => a.includes("TAVSAN"))).toBe(false);
    expect(adlar.some((a) => /^Tavsan Tavukçuluk/.test(a))).toBe(true);
  });
});

describe("refunded rows are not counted anywhere (plan 6.3)", () => {
  it("a refunded expense and a refunded instalment change no figure", () => {
    const g = ofis();
    const ek = { ...g, masraflar: [...g.masraflar, ms({ kayitNo: "X-8", gider: 123456, durum: "İade" })], taksitler: [...g.taksitler, tk({ no: "9", vade: "2026-10-05", tutar: 654321, durum: "İade" })] };
    const once = maliOzet(g, S);
    // the refunded expense is listed among the rows not counted, and nothing else moves
    expect(maliOzet(ek, S)).toEqual({ ...once, sayilmayan: once.sayilmayan + 1 });
  });
});

describe("undated records (found on live: the warning said 5, the window listed 3)", () => {
  const g: MaliGirdi = { ...ofis(), tahsilatlar: [], taksitler: [], masraflar: [ms({ kayitNo: "X-1", tarih: "", gider: 25000 }), ms({ kayitNo: "X-2", tarih: "", gider: 0, gelir: 50000, nevi: "Avans" }), ms({ kayitNo: "X-3", tarih: "", gider: 0, gelir: 0 })] };
  it("lists every record the warning counts, advances too", () => {
    const l = satirlar(g, S, { hedef: "tarihsiz" }).map((x) => x.kayitNo);
    expect(l.sort()).toEqual(["X-1", "X-2"]);
    expect(maliOzet(g, S).tarihsiz.masrafAdet).toBe(l.length);
  });
});

/** 17-K-04 (open question c): the expense list under a period and the büro / sorumlu filters. The list is built from the same rows as the cards. */
describe("the expense list obeys the period and the filters (17-K-04)", () => {
  const toplam = (l: readonly { tutar: number; kod: string }[]): number => l.filter((x) => x.kod === "TRY").reduce((a, x) => a + x.tutar, 0);
  const kombinasyonlar: [string, MaliSecenek][] = [
    ["period only", { ...S, bas: "2026-03-01", bit: "2026-03-31" }],
    ["büro only", { ...S, buro: ["İstanbul"] }],
    ["period and büro", { ...S, bas: "2026-03-01", bit: "2026-03-31", buro: ["İstanbul"] }],
    ["period, büro and sorumlu", { ...S, bas: "2026-01-01", bit: "2026-12-31", buro: ["İstanbul"], sorumlu: ["AY"] }],
    ["sorumlu Sorumlusuz", { ...S, sorumlu: [SORUMLUSUZ] }],
  ];
  for (const [ad, sec] of kombinasyonlar) {
    it(`${ad}: gider, yansıtılan and tahsil edilen lists add up to their cards`, () => {
      const o = maliOzet(ofis(), sec);
      expect(toplam(satirlar(ofis(), sec, { hedef: "gider" }))).toBe(o.masraf.gider);
      expect(toplam(satirlar(ofis(), sec, { hedef: "yansitilan" }))).toBe(o.masraf.yansitilan);
      expect(toplam(satirlar(ofis(), sec, { hedef: "tahsilEdilen" }))).toBe(o.masraf.tahsilEdilen);
    });
  }

  it("names the rows: March 2026 and the İstanbul büro keep only X-1; Ankara's, the client-less, the 2025 and the November rows go", () => {
    const sec: MaliSecenek = { ...S, bas: "2026-03-01", bit: "2026-03-31", buro: ["İstanbul"] };
    expect(satirlar(ofis(), sec, { hedef: "gider" }).map((x) => x.kayitNo)).toEqual(["X-1"]);
    // the advance row (gelir) of the same month and büro is in the advance list only
    expect(satirlar(ofis(), sec, { hedef: "tahsilEdilen" }).map((x) => x.kayitNo)).toEqual(["X-2"]);
  });

  it("the undated expense is outside a bounded period and inside Tümü, with the büro filter it needs a client", () => {
    expect(satirlar(ofis(), { ...S, bas: "2026-01-01", bit: "2026-12-31" }, { hedef: "gider" }).map((x) => x.kayitNo)).not.toContain("X-4");
    expect(satirlar(ofis(), S, { hedef: "gider" }).map((x) => x.kayitNo)).toContain("X-4");
    expect(satirlar(ofis(), { ...S, buro: ["İstanbul"] }, { hedef: "gider" }).map((x) => x.kayitNo)).not.toContain("X-4");
  });
});

describe("ayHareketleri (the chart's month filter)", () => {
  it("is the month's tahsilat and masraf rows together, newest first, whatever period the page is on; the rows add up to the month's bars", () => {
    const g = ofis();
    for (const ay of ["2026-01", "2026-02", "2026-03"]) {
      const r = ayHareketleri(g, { ...S, bas: "2026-03-01", bit: "2026-03-31" }, ay);
      expect(r.every((x) => x.ay === ay && (x.tur === "Tahsilat" || x.tur === "Masraf"))).toBe(true);
      const a = ayaGore(g, { ...S, bas: "2026-01-01", bit: "2026-12-31" }).aylar.find((x) => x.ay === ay);
      expect(r.filter((x) => x.tur === "Masraf" && !x.sayilmaz).reduce((t, x) => t + x.tutar, 0)).toBe(a?.masraf ?? 0);
      expect(r.filter((x) => x.tur === "Tahsilat" && !x.sayilmaz && x.kod === "TRY").reduce((t, x) => t + x.tutar, 0)).toBe(a?.tahsilat.TRY ?? 0);
      expect([...r].map((x) => x.tarih || x.ay)).toEqual([...r].map((x) => x.tarih || x.ay).sort().reverse());
    }
    expect(ayHareketleri(g, S, "2026-02").some((x) => x.tur === "Tahsilat")).toBe(true);
  });
  it("a month with nothing is an empty list", () => {
    expect(ayHareketleri(ofis(), S, "2031-05")).toEqual([]);
  });
});

describe("the büro switch on the money book", () => {
  // the chosen büro leaves out D-0003 and its client M-0002
  const disi = (bagsiz: boolean) => ({ dosya: new Set(["D-0003"]), muvekkil: new Set(["M-0002"]), bagsiz });
  it("leaves out the other büro's clients; a line tied to nobody belongs to the main büro only", () => {
    expect([...masrafKayitNolari(ofis(), { ...S, disi: disi(false) })].sort()).toEqual(["X-1", "X-2", "X-5", "X-6", "X-7"]);
    expect([...masrafKayitNolari(ofis(), { ...S, disi: disi(true) })].sort()).toEqual(["X-1", "X-2", "X-4", "X-5", "X-6", "X-7"]);
  });
  it("a line's dosya decides before its client, however the cell spells the number", () => {
    const g = ofis();
    g.masraflar = [ms({ kayitNo: "X-8", muvekkilNo: "M-0001", dosyaNo: "d-0003" }), ms({ kayitNo: "X-9", muvekkilNo: "M-0002", dosyaNo: "D-0001" })];
    expect([...masrafKayitNolari(g, { ...S, disi: disi(false) })]).toEqual(["X-9"]);
  });
});
