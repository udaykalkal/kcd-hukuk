import { describe, expect, it } from "vitest";
import { alacakYasi, aylikKarsilastirma, enCokOdeyenler, gelirKartlari, kategoriyeGore, karsilastirmaAraligi, kontrolListesi, masrafKartlari, ozetKartlari, tahsilatTablosu, yuzdeDegisim, type Hareket } from "./pano";
import { maliOzet } from "./sorgular";
import type { MaliGirdi, MaliSecenek, MasrafGirdi, TahsilatGirdi } from "./tip";

const th = (o: Partial<TahsilatGirdi>): TahsilatGirdi => ({ kayitNo: "T-0001", tarih: "2026-03-10", ay: "", muvekkilNo: "M-1", muvekkil: "", dosyaNo: "", net: 100000, brut: null, kdv: null, stopaj: null, paraBirimi: "TRY", doviz: null, dovizBrut: null, esmm: "", durum: "Geçerli", sorumlu: "", aciklama: "", ...o });
const ms = (o: Partial<MasrafGirdi>): MasrafGirdi => ({ kayitNo: "X-0001", tarih: "2026-03-12", muvekkilNo: "M-1", muvekkil: "", dosyaNo: "", nevi: "Harç", aciklama: "", gelir: null, gider: 10000, durum: "", tahsil: "", sorumlu: "", ...o });
const S: MaliSecenek = { simdi: "2026-11-25" };
const YIL: MaliSecenek = { ...S, bas: "2026-01-01", bit: "2026-12-31" };

const muvekkiller = [
  { no: "M-1", ad: "Alfa", buro: [], sorumlu: "" },
  { no: "M-2", ad: "Beta", buro: [], sorumlu: "" },
  { no: "M-3", ad: "Gama", buro: [], sorumlu: "" },
  { no: "M-4", ad: "Delta", buro: [], sorumlu: "" },
  { no: "M-5", ad: "Epsilon", buro: [], sorumlu: "" },
];
const bos = { anlasmalar: [], taksitler: [], masraflar: [], dosyalar: [] } as const;

/** Month-level data like the office's: the day is empty for most rows, only the month is typed. */
function gelirOfisi(): MaliGirdi {
  return {
    ...bos,
    muvekkiller,
    tahsilatlar: [
      th({ kayitNo: "T-1", tarih: "2026-01-15", muvekkilNo: "M-1", net: 100000 }),
      th({ kayitNo: "T-2", tarih: "", ay: "Şubat 2026", muvekkilNo: "M-2", net: 200000 }),
      th({ kayitNo: "T-3", tarih: "", ay: "Mart 2026", muvekkilNo: "M-1", net: 300000 }),
      th({ kayitNo: "T-4", tarih: "", ay: "Mart 2026", muvekkilNo: "M-3", net: 50000 }),
      th({ kayitNo: "T-5", tarih: "", ay: "Ekim 2026", muvekkilNo: "M-1", net: 400000 }),
      th({ kayitNo: "T-6", tarih: "2026-11-05", muvekkilNo: "M-1", net: 100000 }),
      th({ kayitNo: "T-7", tarih: "", ay: "Kasım 2026", muvekkilNo: "M-4", net: 150000 }),
      th({ kayitNo: "T-8", tarih: "", ay: "Ocak 2025", muvekkilNo: "M-1", net: 80000 }),
      th({ kayitNo: "T-9", tarih: "", ay: "Şubat 2025", muvekkilNo: "M-2", net: 100000 }),
      th({ kayitNo: "T-10", tarih: "", ay: "Mart 2025", muvekkilNo: "M-1", net: 70000 }),
      th({ kayitNo: "T-11", tarih: "", ay: "Ekim 2025", muvekkilNo: "M-5", net: 200000 }),
      th({ kayitNo: "T-12", tarih: "", ay: "Kasım 2025", muvekkilNo: "M-1", net: 90000 }),
      th({ kayitNo: "T-13", tarih: "", ay: "Aralık 2025", muvekkilNo: "M-1", net: 40000 }),
      th({ kayitNo: "T-14", tarih: "", ay: "Mart 2026", muvekkilNo: "M-1", net: 999999, durum: "Silindi" }),
    ],
  };
}

describe("yuzdeDegisim", () => {
  it("rounds half away from zero and has no answer against nothing", () => {
    expect(yuzdeDegisim(1300000, 540000)).toBe(141);
    expect(yuzdeDegisim(250000, 400000)).toBe(-38);
    expect(yuzdeDegisim(100, 100)).toBe(0);
    expect(yuzdeDegisim(100, 0)).toBeNull();
  });
});

describe("karsilastirmaAraligi: the same months of last year", () => {
  it("cuts a running year at the end of this month and moves it a year back", () => {
    expect(karsilastirmaAraligi(YIL)).toEqual({ bas: "2025-01-01", bit: "2025-11-30" });
  });
  it("a past year is compared whole with the year before; a month with the same month", () => {
    expect(karsilastirmaAraligi({ ...S, bas: "2025-01-01", bit: "2025-12-31" })).toEqual({ bas: "2024-01-01", bit: "2024-12-31" });
    expect(karsilastirmaAraligi({ ...S, bas: "2026-11-01", bit: "2026-11-30" })).toEqual({ bas: "2025-11-01", bit: "2025-11-30" });
  });
  it("no period (Tümü) has no comparison", () => {
    expect(karsilastirmaAraligi(S)).toBeNull();
  });
});

describe("gelirKartlari: month-only rows are counted in their month", () => {
  const k = gelirKartlari(gelirOfisi(), YIL);
  it("tahsilat of the period against the same months of last year (the removed row counts nowhere)", () => {
    expect(k.donem.tutar).toBe(1300000);
    expect(k.donem.adet).toBe(7);
    expect(k.donem.onceki).toBe(540000);
    expect(k.donem.yuzde).toBe(141);
  });
  it("this month against last month, whatever the period chosen", () => {
    const eski = gelirKartlari(gelirOfisi(), { ...S, bas: "2025-01-01", bit: "2025-12-31" });
    for (const x of [k, eski]) {
      expect(x.buAy).toEqual({ ay: "2026-11", tutar: 250000, onceki: 400000, yuzde: -38 });
    }
  });
  it("the average of the last 12 complete months and the best of them (not 0,00 for month-only data)", () => {
    // 2025-11 … 2026-10: 90.000 + 40.000 + 100.000 + 200.000 + 350.000 + 400.000 = 1.180.000 / 12
    expect(k.ortalama).toEqual({ tutar: 98333, enIyi: { ay: "2026-10", tutar: 400000 } });
  });
  it("no payment in those 12 months: the card has no answer", () => {
    expect(gelirKartlari({ ...bos, muvekkiller, tahsilatlar: [th({ tarih: "2020-01-01" })] }, S).ortalama).toBeNull();
  });
  it("paying clients, and how many of them paid for the first time in the period", () => {
    expect(k.odeyen).toEqual({ adet: 4, yeni: 2 });
    expect(gelirKartlari(gelirOfisi(), S).odeyen.yeni).toBeNull();
  });
  it("Tümü has no change figures", () => {
    const t = gelirKartlari(gelirOfisi(), S);
    expect(t.donem.onceki).toBeNull();
    expect(t.donem.yuzde).toBeNull();
    expect(t.donem.tutar).toBe(1300000 + 80000 + 100000 + 70000 + 200000 + 90000 + 40000);
  });
});

describe("aylikKarsilastirma", () => {
  const a = aylikKarsilastirma(gelirOfisi(), S);
  it("twelve months of this year beside the same months of last year; the months not yet come are marked", () => {
    expect(a.aylar).toHaveLength(12);
    expect(a.aylar[0]).toMatchObject({ ay: "2026-01", bu: 100000, onceki: 80000, gelecek: false });
    expect(a.aylar[2]).toMatchObject({ bu: 350000, onceki: 70000 });
    expect(a.aylar[10]).toMatchObject({ bu: 250000, onceki: 90000, gelecek: false });
    expect(a.aylar[11]).toMatchObject({ bu: 0, onceki: 40000, gelecek: true });
  });
  it("the highest bar of this year is named", () => {
    expect(a.enYuksek?.ay).toBe("2026-10");
  });
  it("the bars add up to the tahsilat of the year", () => {
    expect(a.aylar.reduce((t, x) => t + x.bu, 0)).toBe(1300000);
  });
});

describe("enCokOdeyenler", () => {
  it("the top n with their share, the rest as one row, and the three add up to the period's total", () => {
    const r = enCokOdeyenler(gelirOfisi(), YIL, 2);
    expect(r.toplam).toBe(1300000);
    expect(r.satirlar.map((x) => [x.ad, x.tutar, x.pay])).toEqual([["Alfa", 900000, 6923], ["Beta", 200000, 1538]]);
    expect(r.diger).toEqual({ adet: 2, tutar: 200000, pay: 1538 });
    expect(r.eslesmemis).toBeNull();
    expect(r.satirlar.reduce((t, x) => t + x.tutar, 0) + (r.diger?.tutar ?? 0)).toBe(r.toplam);
  });
  it("rows with no müvekkil are one separate row, so the shares still add up", () => {
    const g = gelirOfisi();
    const r = enCokOdeyenler({ ...g, tahsilatlar: [...g.tahsilatlar, th({ kayitNo: "T-20", tarih: "2026-05-01", muvekkilNo: "", muvekkil: "Haksan", net: 100000 })] }, YIL, 10);
    expect(r.eslesmemis).toEqual({ adet: 1, tutar: 100000, pay: 714 });
    expect(r.diger).toBeNull();
    expect(r.satirlar.reduce((t, x) => t + x.tutar, 0) + 100000).toBe(r.toplam);
  });
});

describe("tahsilatTablosu", () => {
  it("rows by month, newest first, each month with its total; the totals add up to the period's tahsilat", () => {
    const t = tahsilatTablosu(gelirOfisi(), YIL);
    expect(t.aylar.map((x) => x.ay)).toEqual(["2026-11", "2026-10", "2026-03", "2026-02", "2026-01"]);
    expect(t.aylar[0]?.toplam).toEqual({ TRY: 250000 });
    expect(t.aylar[2]?.satirlar.map((s) => s.kayitNo).sort()).toEqual(["T-3", "T-4"]);
    expect(t.aylar.reduce((x, a) => x + (a.toplam.TRY ?? 0), 0)).toBe(1300000);
  });
  it("the Tür column is offered only when some row has a value", () => {
    expect(tahsilatTablosu(gelirOfisi(), YIL).turVar).toBe(false);
    const g = gelirOfisi();
    const t = tahsilatTablosu({ ...g, tahsilatlar: g.tahsilatlar.map((x) => (x.kayitNo === "T-1" ? { ...x, tur: "Arabuluculuk" } : x)) }, YIL);
    expect(t.turVar).toBe(true);
    expect(t.aylar.flatMap((a) => a.satirlar).find((s) => s.kayitNo === "T-1")?.tur).toBe("Arabuluculuk");
  });
  it("a row the program tied itself carries its reason", () => {
    const g = gelirOfisi();
    const t = tahsilatTablosu({ ...g, tahsilatlar: g.tahsilatlar.map((x) => (x.kayitNo === "T-2" ? { ...x, eslesme: { yol: "kesin_oneri" as const, neden: "Ad tek müvekkile uyuyor" } } : x)) }, YIL);
    expect(t.aylar.flatMap((a) => a.satirlar).find((s) => s.kayitNo === "T-2")?.otomatik).toBe("Ad tek müvekkile uyuyor");
  });
});

describe("ozetKartlari: a card only when it says something the net does not", () => {
  const ozet = (l: Partial<TahsilatGirdi>[]) => ozetKartlari(maliOzet({ ...bos, muvekkiller, tahsilatlar: l.map((x, i) => th({ kayitNo: `T-${i}`, ...x })) }, YIL));
  it("equal net and brüt, no KDV, no stopaj, no receipt issued: no extra card", () => {
    expect(ozet([{ esmm: "Kesilmedi" }, { esmm: "Kesilmedi", brut: 100000 }])).toEqual({ brut: false, kdv: false, stopaj: false, makbuz: false });
  });
  it("each appears when one row makes it different", () => {
    expect(ozet([{ brut: 120000 }]).brut).toBe(true);
    expect(ozet([{ kdv: 20000 }]).kdv).toBe(true);
    expect(ozet([{ stopaj: 1 }]).stopaj).toBe(true);
    expect(ozet([{ esmm: "Kesildi" }, { esmm: "Kesilmedi" }]).makbuz).toBe(true);
  });
  it("every receipt issued: nothing is left to issue, so no card", () => {
    expect(ozet([{ esmm: "Kesildi" }]).makbuz).toBe(false);
  });
});

describe("kontrolListesi: a line only when its column is in use", () => {
  it("makbuz is listed when some receipt was issued; the unmatched rows when there are any", () => {
    const g = gelirOfisi();
    expect(kontrolListesi(g, YIL)).toEqual([]);
    const l = kontrolListesi({ ...g, tahsilatlar: [...g.tahsilatlar.map((x) => (x.kayitNo === "T-1" ? { ...x, makbuz: "Kesildi" } : { ...x, makbuz: "Kesilmedi" })), th({ kayitNo: "T-30", tarih: "2026-05-01", muvekkilNo: "", muvekkil: "Haksan", net: 70000, makbuz: "Kesilmedi" })] }, YIL);
    expect(l.map((x) => x.kod)).toEqual(["makbuz", "muvekkil"]);
    expect(l[0]).toMatchObject({ adet: 7, tutar: { TRY: 1300000 - 100000 + 70000 } });
    expect(l[1]).toMatchObject({ adet: 1, tutar: { TRY: 70000 } });
  });
  it("an instalment past its day is listed", () => {
    const g = gelirOfisi();
    const l = kontrolListesi({ ...g, anlasmalar: [{ kayitNo: "A-1", muvekkilNo: "M-1", muvekkil: "", dosyaNo: "", tur: "", tutar: 100000, paraBirimi: "TRY", durum: "Aktif", sorumlu: "" }], taksitler: [{ anlasma: "A-1", no: "1", vade: "2026-10-01", tutar: 5000, durum: "Bekliyor", tahsilat: "" }] }, YIL);
    expect(l).toEqual([{ kod: "taksit", adet: 1, tutar: { TRY: 5000 } }]);
  });
});

const h = (muv: string, tarih: string, delta: number): Hareket => ({ muv, ad: muv, tarih, delta });

describe("alacakYasi: what a client owes, aged FIFO by the oldest movement still unpaid", () => {
  const BUGUN = "2026-04-30";
  it("a payment goes to the oldest expense first; the rest keeps its own age", () => {
    const r = alacakYasi([h("A", "2026-01-10", -1000), h("A", "2026-02-10", -500), h("A", "2026-03-01", 600)], BUGUN);
    const a = r.musteriler.find((x) => x.muv === "A");
    expect(a).toMatchObject({ borc: 900, enEskiGun: 110, kovalar: [0, 500, 400] });
    expect(r.kovalar).toEqual([0, 500, 400]);
  });
  it("an advance is spent first; only what it did not cover is owed, dated by the expense that went over", () => {
    const r = alacakYasi([h("B", "2026-01-05", 1000), h("B", "2026-02-01", -600), h("B", "2026-03-20", -700)], BUGUN);
    expect(r.musteriler.find((x) => x.muv === "B")).toMatchObject({ borc: 300, enEskiGun: 41, kovalar: [0, 300, 0] });
  });
  it("a client with money left is not owed anything and is not listed", () => {
    const r = alacakYasi([h("C", "2026-01-05", 1000), h("C", "2026-02-01", -400)], BUGUN);
    expect(r.musteriler).toEqual([]);
    expect(r.kovalar).toEqual([0, 0, 0]);
  });
  it("the sum of the buckets is the sum of what clients owe, which is the negative balances", () => {
    const hs = [h("A", "2026-01-10", -1000), h("A", "2026-03-01", 600), h("B", "2026-04-15", -250), h("D", "2026-03-01", 900), h("D", "2026-04-01", -100)];
    const r = alacakYasi(hs, BUGUN);
    const negatif = ["A", "B", "D"].map((m) => hs.filter((x) => x.muv === m).reduce((t, x) => t + x.delta, 0)).filter((b) => b < 0).reduce((t, b) => t - b, 0);
    expect(r.kovalar.reduce((t, x) => t + x, 0)).toBe(negatif);
    expect(r.toplamBorc).toBe(negatif);
  });
  it("day 30 is still 0–30, day 31 is 31–90, day 90 is 31–90, day 91 is 90+", () => {
    const k = (gun: string) => alacakYasi([h("A", gun, -100)], "2026-07-01").kovalar;
    expect(k("2026-06-01")).toEqual([100, 0, 0]);
    expect(k("2026-05-31")).toEqual([0, 100, 0]);
    expect(k("2026-04-02")).toEqual([0, 100, 0]);
    expect(k("2026-04-01")).toEqual([0, 0, 100]);
  });
  it("a movement with no date is the oldest and is aged as 90+", () => {
    const r = alacakYasi([h("A", "", -100), h("A", "2026-04-20", -50)], BUGUN);
    expect(r.musteriler[0]).toMatchObject({ borc: 150, kovalar: [50, 0, 100] });
  });
  it("on the same day a payment is counted before the expense", () => {
    const r = alacakYasi([h("A", "2026-04-10", -100), h("A", "2026-04-10", 100)], BUGUN);
    expect(r.musteriler).toEqual([]);
  });
  it("the largest debt is first; how many are over 90 days is counted", () => {
    const r = alacakYasi([h("A", "2026-04-20", -100), h("B", "2025-12-01", -300), h("C", "2026-03-01", -200)], BUGUN);
    expect(r.musteriler.map((x) => x.muv)).toEqual(["B", "C", "A"]);
    expect(r.doksandanEski).toBe(1);
  });
});

describe("masrafKartlari", () => {
  const g = (): MaliGirdi => ({
    ...bos,
    muvekkiller,
    tahsilatlar: [],
    masraflar: [
      ms({ kayitNo: "X-1", muvekkilNo: "M-1", tarih: "2026-01-10", gider: 100000, belgeDurumu: "VAR", kategori: "Harç" }),
      ms({ kayitNo: "X-2", muvekkilNo: "M-1", tarih: "2026-02-10", gider: null, gelir: 300000 }),
      ms({ kayitNo: "X-3", muvekkilNo: "M-2", tarih: "2026-02-15", gider: 50000, belgeDurumu: "yok", kategori: "Noter" }),
      ms({ kayitNo: "X-4", muvekkilNo: "M-2", tarih: "2026-11-03", gider: 20000, belgeDurumu: "NO", kategori: "Harç" }),
      ms({ kayitNo: "X-5", muvekkilNo: "M-3", tarih: "2026-11-10", gider: 5000, belgeDurumu: "YES" }),
      ms({ kayitNo: "X-6", muvekkilNo: "M-3", tarih: "2026-06-10", gider: 9999, durum: "Silindi", belgeDurumu: "yok" }),
      ms({ kayitNo: "X-7", muvekkilNo: "", tarih: "2026-11-11", gider: 1000, belgeDurumu: "" }),
    ],
  });
  const k = masrafKartlari(g(), YIL);
  it("advance held for clients, with the clients' count", () => {
    // M-1: 300.000 − 100.000 = +200.000
    expect(k.avans).toEqual({ tutar: 200000, musteri: 1 });
  });
  it("what clients owe: the negative balances, the clients, and those over 90 days", () => {
    // M-2: −70.000 (oldest 2026-02-15, 283 days), M-3: −5.000 (15 days)
    expect(k.alinacak).toEqual({ tutar: 75000, musteri: 2, doksandanEski: 1 });
  });
  it("spent this month, with the rows (the removed row is not counted; the row with no müvekkil is)", () => {
    expect(k.buAy).toEqual({ ay: "2026-11", tutar: 26000, adet: 3 });
  });
  it("expenses without a document: counted from BELGE DURUMU in any of its spellings, only when the column has values", () => {
    expect(k.belgesiz).toEqual({ adet: 2, tutar: 70000 });
    const bosKolon = masrafKartlari({ ...g(), masraflar: g().masraflar.map((x) => ({ ...x, belgeDurumu: "" })) }, YIL);
    expect(bosKolon.belgesiz).toBeNull();
  });
  it("the ageing the cards come from is the same call (the clients owed are the two)", () => {
    expect(k.yas.musteriler.map((x) => x.muv)).toEqual(["M-2", "M-3"]);
    expect(k.yas.kovalar.reduce((t, x) => t + x, 0)).toBe(k.alinacak.tutar);
  });
});

describe("kategoriyeGore: only when the KATEGORİ column has values", () => {
  const g = (kat: (string | undefined)[]): MaliGirdi => ({ ...bos, muvekkiller, tahsilatlar: [], masraflar: kat.map((c, i) => ms({ kayitNo: `X-${i}`, gider: (i + 1) * 1000, ...(c !== undefined ? { kategori: c } : {}) })) });
  it("is null while no row has a category", () => {
    expect(kategoriyeGore(g([undefined, "", " "]), YIL)).toBeNull();
  });
  it("groups the expenses by category, folding case, the empty ones last as Kategorisiz; the groups add up to the period's gider", () => {
    const r = kategoriyeGore(g(["Harç", "harç ", "Noter", ""]), YIL);
    expect(r?.satirlar.map((x) => [x.kategori, x.adet, x.gider])).toEqual([["Harç", 2, 3000], ["Noter", 1, 3000], ["Kategorisiz", 1, 4000]]);
    expect(r?.toplam).toBe(10000);
  });
});
