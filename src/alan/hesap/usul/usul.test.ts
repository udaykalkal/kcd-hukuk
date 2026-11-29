import { describe, expect, it } from "vitest";
import { type Kurus } from "../../../cekirdek/para";
import { DENEME, okumaYap, TL } from "../deneme";
import { dilimleriOku, dilimliUcret, tlMetni, type HesapDonus } from "../ortak";
import { damgaVergisi, giderAvansi, kamuGecikmeZammi, tanikUcreti } from "./diger";
import { kismiOdemeliFaiz } from "./faizKismi";
import { harc } from "./harc";
import { AAUT_DILIM } from "./tablolar";
import { arabuluculukDilimli, icraVekaletUcreti, seriOrani, seriToplami, vekaletUcreti, type VekaletGirdi } from "./vekalet";

const ok = (d: HesapDonus) => {
  if (!d.ok) throw new Error(`beklenen sonuç yok: ${d.metin}`);
  return d.cikti;
};
const k = (n: number) => n as Kurus;
/** The same amount as a straight loop over the tiers, with plain numbers (independent of `dilimliUcret`). */
function dilimDongu(deger: number, tablo: { w: number; r: number }[], son: number): number {
  let kalan = deger;
  let toplam = 0;
  for (const t of tablo) {
    const al = Math.min(kalan, t.w);
    toplam += Math.round((al * t.r) / 100000);
    kalan -= al;
  }
  return toplam + Math.round((kalan * son) / 100000);
}
const DT = [{ w: TL(600_000), r: 16_000 }, { w: TL(600_000), r: 15_000 }, { w: TL(1_200_000), r: 14_000 }];

describe("dilimli ücret", () => {
  const dilimler = dilimleriOku(DENEME, AAUT_DILIM);
  it("matches the tariff service for 1.000.000 TL (96.000 + 60.000 = 156.000)", () => {
    expect(dilimler).not.toBeNull();
    expect(dilimliUcret(TL(1_000_000), dilimler ?? [])?.toplam).toBe(TL(156_000));
  });
  it("agrees with a plain loop for many amounts, past every tier", () => {
    for (const d of [TL(1), TL(599_999.99), TL(600_000), TL(1_200_000.01), TL(2_400_000), TL(7_654_321.09)]) {
      expect(dilimliUcret(d, dilimler ?? [])?.toplam).toBe(dilimDongu(d, DT, 13_000));
    }
  });
  it("is not entered without the last-tier rate, or with a tier missing its rate", () => {
    expect(dilimleriOku(okumaYap({ [AAUT_DILIM]: { "Dilim 1 tutarı": 1 } }), AAUT_DILIM)).toBeNull();
    expect(dilimleriOku(okumaYap({ [AAUT_DILIM]: { "Dilim 1 tutarı": 1, "Dilim 1 oranı": 1 } }), AAUT_DILIM)).toBeNull();
  });
});

describe("harçlar", () => {
  it("karar ve ilam harcı of 100.000 TL is 6.831,00 TL (tariff service: 100000/1000 × 68,31)", () => {
    const c = ok(harc("karar", TL(100_000), null, DENEME, "2026"));
    expect(c.buyuk).toBe("6.831,00 TL");
    expect(c.ikinci).toBe("5.123,25 TL");
  });
  it("peşin harç is a quarter", () => {
    expect(ok(harc("pesin", TL(100_000), null, DENEME, "2026")).buyuk).toBe("1.707,75 TL");
  });
  it("nispi harç never goes below the maktu harç", () => {
    const c = ok(harc("karar", TL(5_000), null, DENEME, "2026"));
    expect(c.buyuk).toBe("732,00 TL");
  });
  it("istinaf: başvurma harcı plus the unpaid part of the karar harcı; a larger paid amount is flagged", () => {
    expect(ok(harc("istinaf", TL(100_000), null, DENEME, "2026")).buyuk).toBe("6.123,25 TL");
    expect(ok(harc("temyiz", TL(100_000), TL(7_000), DENEME, "2026")).uyarilar.join(" ")).toContain("fazla");
    expect(ok(harc("istinaf", null, null, DENEME, "2026")).buyuk).toBe("1.000,00 TL");
  });
  it("says plainly that the table is not entered", () => {
    expect(harc("karar", TL(1_000), null, okumaYap(), "2026")).toEqual({ ok: false, metin: "Harçlar tarifesi 2026 girilmedi · yönetici girer", eksikTablo: true });
  });
  it("waits while the amount is blank", () => {
    expect(harc("karar", null, null, DENEME, "2026")).toMatchObject({ ok: false, bekle: true });
  });
});

describe("vekâlet ücreti", () => {
  const girdi = (e: Partial<VekaletGirdi>): VekaletGirdi => ({ yer: "Asliye hukuk mahkemesi", nispi: true, kabul: null, ret: null, seriToplam: null, seriSira: null, karsi: false, ...e });
  it("kabul 1.000.000 TL: 156.000 TL (tariff service, AAÜT m. 13)", () => {
    expect(ok(vekaletUcreti(girdi({ kabul: TL(1_000_000) }), DENEME, "2026")).buyuk).toBe("156.000,00 TL");
  });
  it("karşı vekâlet, 400.000 kabul and 600.000 ret: 64.000 for the plaintiff, 96.000 for the defendant (tariff service)", () => {
    const c = ok(vekaletUcreti(girdi({ kabul: TL(400_000), ret: TL(600_000), karsi: true }), DENEME, "2026"));
    expect([c.buyuk, c.ikinci]).toEqual(["64.000,00 TL", "96.000,00 TL"]);
    expect(c.satirlar.map((s) => s.metin).join("\n")).toContain("aradaki fark 32.000,00 TL");
  });
  it("lifts a small claim to the maktu and caps it at the amount itself", () => {
    expect(ok(vekaletUcreti(girdi({ kabul: TL(100_000) }), DENEME, "2026")).buyuk).toBe("45.000,00 TL");
    expect(ok(vekaletUcreti(girdi({ kabul: TL(30_000) }), DENEME, "2026")).buyuk).toBe("30.000,00 TL");
  });
  it("maktu work takes the court's maktu; a second kind of court reads its own row", () => {
    expect(ok(vekaletUcreti(girdi({ nispi: false, kabul: TL(1) }), DENEME, "2026")).buyuk).toBe("45.000,00 TL");
    expect(ok(vekaletUcreti(girdi({ yer: "Sulh hukuk mahkemesi", nispi: false, ret: TL(1) }), DENEME, "2026")).buyuk).toBe("30.000,00 TL");
  });
  it("series (AAÜT m. 22): the share by place, and the total of the series", () => {
    expect([seriOrani(1), seriOrani(10), seriOrani(11), seriOrani(50), seriOrani(51), seriOrani(100), seriOrani(101)]).toEqual([100, 100, 50, 50, 40, 40, 25]);
    expect(ok(vekaletUcreti(girdi({ kabul: TL(1_000_000), seriToplam: 12, seriSira: 11 }), DENEME, "2026")).buyuk).toBe("78.000,00 TL");
    // 10 full + 2 half of 156.000 = 1.560.000 + 156.000
    const t = seriToplami(TL(156_000), 12);
    expect(t?.toplam).toBe(10 * TL(156_000) + 2 * TL(78_000));
    // independent: add file by file
    let sum = 0;
    for (let i = 1; i <= 120; i++) sum += Math.round((TL(156_000) * seriOrani(i)) / 100);
    expect(seriToplami(TL(156_000), 120)?.toplam).toBe(sum);
  });
  it("refuses a place in the series beyond the total, and says which table is missing", () => {
    expect(vekaletUcreti(girdi({ kabul: TL(1_000), seriToplam: 3, seriSira: 4 }), DENEME, "2026")).toMatchObject({ ok: false });
    expect(vekaletUcreti(girdi({ kabul: TL(1_000) }), okumaYap({ "aaut-maktu": { "Asliye hukuk mahkemesi": 1 } }), "2026")).toEqual({ ok: false, metin: "AAÜT nispi dilimleri 2026 girilmedi · yönetici girer", eksikTablo: true });
  });
  it("icra: tiers on the takip miktarı, the icra dairesi maktu, three quarters when paid in time (tariff service: 117.000)", () => {
    expect(ok(icraVekaletUcreti(TL(1_000_000), false, DENEME, "2026")).buyuk).toBe("156.000,00 TL");
    expect(ok(icraVekaletUcreti(TL(1_000_000), true, DENEME, "2026")).buyuk).toBe("117.000,00 TL");
    expect(ok(icraVekaletUcreti(TL(20_000), false, DENEME, "2026")).buyuk).toBe("9.000,00 TL");
  });
});

describe("arabuluculuk ücreti (dilimli)", () => {
  it("anlaşma: tiers, shared by the parties", () => {
    // 600.000 × 6 % + 400.000 × 5 % = 36.000 + 20.000
    const c = ok(arabuluculukDilimli(true, "diger", TL(1_000_000), 2, DENEME, "2026"));
    expect([c.buyuk, c.ikinci]).toEqual(["56.000,00 TL", "28.000,00 TL"]);
  });
  it("no agreement: the tariff's fixed total for 3 taraf; an odd kuruş is said", () => {
    expect(ok(arabuluculukDilimli(false, "diger", null, 3, DENEME, "2026")).buyuk).toBe("2.200,00 TL");
    expect(ok(arabuluculukDilimli(false, "diger", null, 3, DENEME, "2026")).satirlar.map((s) => s.metin).join(" ")).toContain("artık");
  });
});

describe("gider avansı, tanık, damga", () => {
  it("gider avansı: 5 × 4 taraf × 100 + 530 + the typed costs = 2.000 + 530 + 2.000 + 10", () => {
    const c = ok(giderAvansi({ taraf: 4, bilirkisi: TL(2_000), kesif: null, tanik: null, diger: TL(10) }, DENEME, "2026"));
    expect(c.buyuk).toBe("4.540,00 TL");
  });
  it("tanık ücreti: the daily range, tanıks and days", () => {
    expect(ok(tanikUcreti(2, 3, null, DENEME, "2026")).buyuk).toBe("780,00 TL - 1.200,00 TL"); // 2 × 3 × 130, 2 × 3 × 200
    expect(tanikUcreti(0, 1, null, DENEME, "2026")).toMatchObject({ ok: false });
  });
  it("damga vergisi: rate, and the ceiling", () => {
    expect(ok(damgaVergisi("sozlesme", TL(1_000_000), DENEME, "2026")).buyuk).toBe("9.480,00 TL"); // 1.000.000 × 9,48 ‰
    expect(ok(damgaVergisi("ihale", TL(1_000_000), DENEME, "2026")).buyuk).toBe("5.690,00 TL"); // 1.000.000 × 5,69 ‰
    const c = ok(damgaVergisi("karar", TL(100_000_000), DENEME, "2026"));
    expect(c.buyuk).toBe("100.000,00 TL");
    expect(c.satirlar.map((s) => s.metin).join(" ")).toContain("azami");
  });
  it("name the missing table in every one", () => {
    const bos = okumaYap();
    expect(giderAvansi({ taraf: 1, bilirkisi: null, kesif: null, tanik: null, diger: null }, bos, "2026")).toMatchObject({ metin: "Gider avansı tarifesi 2026 girilmedi · yönetici girer" });
    expect(tanikUcreti(1, 1, null, bos, "2026")).toMatchObject({ metin: "Tanık ücreti 2026 girilmedi · yönetici girer" });
    expect(damgaVergisi("karar", TL(1), bos, "2026")).toMatchObject({ metin: "Damga vergisi 2026 girilmedi · yönetici girer" });
  });
});

describe("kısmi ödemeli faiz (TBK 100)", () => {
  const oran = [{ a: "2026-01-01", b: 24_000 }];
  /** Interest by adding the numerator day by day, rounded once at the end (independent of `faizHesapla`). */
  const gunGun = (ana: number, gun: number, yb: number) => {
    let pay = 0n;
    for (let i = 0; i < gun; i++) pay += BigInt(ana) * BigInt(yb);
    return Number((pay * 2n + 36_500_000n) / (2n * 36_500_000n));
  };
  it("imputes a payment to masraf, then faiz, then anapara and goes on with what is left", () => {
    const r = kismiOdemeliFaiz({ ana: TL(100_000), masraf: TL(500), baslangic: "2026-01-01", bitis: "2026-07-01", oranlar: oran, tablo: "Yasal faiz", odemeler: [{ gun: "2026-03-01", tutar: TL(20_000) }] });
    if (!r.ok) throw new Error("hesap yok");
    const f1 = gunGun(TL(100_000), 59, 24_000);
    const ana2 = TL(100_000) - (TL(20_000) - TL(500) - f1);
    const f2 = gunGun(ana2, 122, 24_000);
    expect(r.deger).toMatchObject({ kalanAna: ana2, kalanFaiz: f2, kalanMasraf: 0, toplam: ana2 + f2, islemisFaiz: f1 + f2 });
    expect(r.deger.satirlar.some((s) => s.kural.startsWith("TBK 100"))).toBe(true);
  });
  it("a payment that does not cover the interest leaves interest owed, and the principal untouched", () => {
    const r = kismiOdemeliFaiz({ ana: TL(100_000), masraf: TL(0), baslangic: "2026-01-01", bitis: "2026-04-11", oranlar: oran, tablo: "Yasal faiz", odemeler: [{ gun: "2026-03-01", tutar: TL(1_000) }] });
    if (!r.ok) throw new Error("hesap yok");
    const f1 = gunGun(TL(100_000), 59, 24_000);
    expect(r.deger.kalanAna).toBe(TL(100_000));
    expect(r.deger.kalanFaiz).toBe(f1 - TL(1_000) + gunGun(TL(100_000), 41, 24_000));
  });
  it("an overpayment is reported, a payment outside the period is refused", () => {
    const r = kismiOdemeliFaiz({ ana: TL(1_000), masraf: TL(0), baslangic: "2026-01-01", bitis: "2026-02-01", oranlar: oran, tablo: "Yasal faiz", odemeler: [{ gun: "2026-01-15", tutar: TL(5_000) }] });
    expect(r.ok && r.deger.fazlaOdeme).toBeGreaterThan(0);
    expect(kismiOdemeliFaiz({ ana: TL(1_000), masraf: TL(0), baslangic: "2026-01-01", bitis: "2026-02-01", oranlar: oran, tablo: "x", odemeler: [{ gun: "2026-03-01", tutar: TL(10) }] })).toMatchObject({ ok: false });
  });
  it("changing rates by period", () => {
    const r = kismiOdemeliFaiz({ ana: TL(10_000), masraf: TL(0), baslangic: "2026-01-01", bitis: "2026-07-01", oranlar: [...oran, { a: "2026-04-01", b: 36_000 }], tablo: "x", odemeler: [] });
    expect(r.ok && r.deger.toplam).toBe(TL(10_000) + gunGun(TL(10_000), 90, 24_000) + gunGun(TL(10_000), 91, 36_000));
  });
});

describe("kamu alacağında gecikme zammı (6183 m. 51)", () => {
  it("whole months and a fraction by days: 2 ay 15 gün × %3,7 on 100.000 TL = 9.251,00 TL", () => {
    const c = ok(kamuGecikmeZammi(TL(100_000), "2026-01-31", "2026-04-15", DENEME, "2026"));
    expect(c.buyuk).toBe("9.251,00 TL"); // 100000 × (0,037 × 2 + 0,001234 × 15)
    expect(c.ikinci).toBe("109.251,00 TL");
  });
  it("months keep the rate of their first day; the leftover days follow the rate by day (new rate from its day on)", () => {
    const o = okumaYap({}, { "gecikme-zammi-donem": [{ a: "2025-11-13", b: 3_700 }, { a: "2026-03-01", b: 4_000 }] });
    const c = ok(kamuGecikmeZammi(TL(100_000), "2026-01-31", "2026-04-15", o, "2026"));
    // months from 31.01: 31.01-28.02 (first day 01.02: 3,7 %), 28.02-31.03 (first day 01.03: 4 %); 15 leftover days 01.04-15.04 at 4 %
    const bir = Math.round(100_000 * 0.037 * 100);
    const iki = Math.round(100_000 * (0.04 + 0.001334 * 15) * 100);
    expect(c.buyuk).toBe(tlMetni(k(bir + iki)));
  });
  it("refuses a vade before the first row, and names a missing table", () => {
    expect(kamuGecikmeZammi(TL(1), "2025-01-01", "2026-01-01", DENEME, "2026")).toMatchObject({ ok: false });
    expect(kamuGecikmeZammi(TL(1), "2026-01-01", "2026-02-01", okumaYap(), "2026")).toMatchObject({ eksikTablo: true });
  });
});

describe("GİB Tahsilat Genel Tebliği A/1", () => {
  const oranlar = okumaYap({}, { "gecikme-zammi-donem": [{ a: "2006-01-01", b: 2_500 }] });
  it("matches official examples 4, 6, 7 and the statutory one-lira minimum", () => {
    const tutar = (ana: number, vade: string, odeme: string) => ok(kamuGecikmeZammi(TL(ana), vade, odeme, oranlar, "2007")).buyuk;
    expect(tutar(5000, "2006-11-30", "2007-01-15")).toBe("187,55 TL");
    expect(tutar(1000, "2006-12-31", "2007-01-30")).toBe("25,00 TL");
    expect(tutar(5000, "2007-04-30", "2007-05-31")).toBe("125,00 TL");
    expect(tutar(5000, "2007-04-30", "2007-05-30")).toBe("125,00 TL");
    expect(tutar(10, "2006-12-25", "2007-02-25")).toBe("1,00 TL");
  });
});
