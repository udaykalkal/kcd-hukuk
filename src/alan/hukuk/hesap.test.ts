import { describe, expect, it } from "vitest";
import type { Kurus } from "../../cekirdek/para";
import { aaut, arabuluculuk, asgariUcret, bilirkisi, gecikmeZammi, infaz, yuzdeAl } from "./hesap";

const k = (n: number) => n as Kurus;

describe("yuzdeAl", () => {
  it("rounds the spec products once, half away from zero", () => {
    expect(yuzdeAl(k(33_333_333), 6_000)).toBe(2_000_000);
    expect(yuzdeAl(k(1_001), 1_500)).toBe(15);
    expect(yuzdeAl(k(-1), 50_000)).toBe(-1);
  });

  it("refuses a rate that is not an integer yüzde binde", () => {
    expect(yuzdeAl(k(100_000), 4_500.4)).toBeNull();
  });
});

describe("aaut", () => {
  it("takes the nispi fee when it is above the minimum", () => {
    expect(aaut(k(48_500_000), k(2_000_000), 6_000)).toEqual({
      ok: true,
      deger: 2_910_000,
      adimlar: [
        "Dava değeri 485.000,00 TL.",
        "Nispi oran %6: 29.100,00 TL > maktu 20.000,00 TL. Sonuç 29.100,00 TL.",
      ],
    });
  });

  it("takes the minimum when the rate yields less", () => {
    expect(aaut(k(10_000_000), k(2_000_000), 6_000)).toEqual({
      ok: true,
      deger: 2_000_000,
      adimlar: [
        "Dava değeri 100.000,00 TL.",
        "Nispi oran %6: 6.000,00 TL < maktu 20.000,00 TL. Sonuç 20.000,00 TL.",
      ],
    });
  });

  it("rounds 1.999.999,98 kuruş once, half away from zero", () => {
    expect(aaut(k(33_333_333), k(100), 6_000)).toEqual({
      ok: true,
      deger: 2_000_000,
      adimlar: [
        "Dava değeri 333.333,33 TL.",
        "Nispi oran %6: 20.000,00 TL > maktu 1,00 TL. Sonuç 20.000,00 TL.",
      ],
    });
  });

  it("refuses a bad amount before it reads the table", () => {
    expect(aaut(k(0), undefined, undefined)).toEqual({ ok: false, kod: "tutar_gecersiz", alanlar: ["deger"] });
    expect(aaut(null, k(2_000_000), 6_000)).toEqual({ ok: false, kod: "tutar_gecersiz", alanlar: ["deger"] });
    expect(aaut(k(10.555), k(2_000_000), 6_000)).toEqual({ ok: false, kod: "tutar_gecersiz", alanlar: ["deger"] });
  });

  it("asks for the table when a value is missing", () => {
    expect(aaut(k(48_500_000), undefined, 6_000)).toEqual({ ok: false, kod: "resmi_deger_yok", p: { tablo: "AAÜT" } });
  });

  it("does not round a fractional table amount or rate", () => {
    expect(aaut(k(48_500_000), k(10.555), 6_000)).toEqual({ ok: false, kod: "tutar_gecersiz" });
    expect(aaut(k(48_500_000), k(2_000_000), 6.5)).toEqual({ ok: false, kod: "oran_gecersiz" });
  });
});

describe("arabuluculuk", () => {
  it("uses the minimum and splits it evenly", () => {
    expect(arabuluculuk(k(25_000_000), 3, k(600_000), 2_000)).toEqual({
      ok: true,
      deger: { ucret: 600_000, paylar: [k(200_000), k(200_000), k(200_000)] },
      adimlar: [
        "Uzlaşı tutarı 250.000,00 TL. Nispi oran %2: 5.000,00 TL < asgari 6.000,00 TL. Ücret 6.000,00 TL.",
        "Paylar: 2.000,00 TL, 2.000,00 TL, 2.000,00 TL.",
      ],
    });
  });

  it("gives the leftover kuruş to the first parties", () => {
    const sonuc = arabuluculuk(k(5_000), 3, k(100), 1_000);
    expect(sonuc).toEqual({
      ok: true,
      deger: { ucret: 100, paylar: [k(34), k(33), k(33)] },
      adimlar: [
        "Uzlaşı tutarı 50,00 TL. Nispi oran %1: 0,50 TL < asgari 1,00 TL. Ücret 1,00 TL.",
        "Paylar: 0,34 TL, 0,33 TL, 0,33 TL.",
        "Kuruş artığı ilk taraflara birer kuruş yazıldı.",
      ],
    });
    if (!sonuc.ok) return;
    expect(sonuc.deger.paylar.reduce((a, b) => a + b, 0)).toBe(sonuc.deger.ucret);
  });

  it("keeps a single party's share equal to the fee", () => {
    expect(arabuluculuk(k(100_000_000), 1, k(600_000), 2_000)).toEqual({
      ok: true,
      deger: { ucret: 2_000_000, paylar: [k(2_000_000)] },
      adimlar: [
        "Uzlaşı tutarı 1.000.000,00 TL. Nispi oran %2: 20.000,00 TL > asgari 6.000,00 TL. Ücret 20.000,00 TL.",
        "Paylar: 20.000,00 TL.",
      ],
    });
  });

  it("refuses the inputs before a missing table", () => {
    expect(arabuluculuk(k(25_000_000), 0, k(600_000), 2_000)).toEqual({ ok: false, kod: "taraf_gecersiz" });
    expect(arabuluculuk(k(25_000_000), 1.5, undefined, undefined)).toEqual({ ok: false, kod: "taraf_gecersiz" });
    expect(arabuluculuk(null, 2, k(600_000), 2_000)).toEqual({ ok: false, kod: "tutar_gecersiz" });
    expect(arabuluculuk(k(25_000_000), 2, undefined, 2_000)).toEqual({
      ok: false,
      kod: "resmi_deger_yok",
      p: { tablo: "Arabuluculuk ücreti" },
    });
  });
});

describe("bilirkisi", () => {
  it("adds the hourly amount to the floor", () => {
    expect(bilirkisi(600, k(150_000), k(25_000))).toEqual({
      ok: true,
      deger: 300_000,
      adimlar: ["Taban ücret 1.500,00 TL.", "6 saat × 250,00 TL = 1.500,00 TL.", "Toplam 3.000,00 TL."],
    });
    expect(bilirkisi(150, k(150_000), k(25_000))).toEqual({
      ok: true,
      deger: 187_500,
      adimlar: ["Taban ücret 1.500,00 TL.", "1,5 saat × 250,00 TL = 375,00 TL.", "Toplam 1.875,00 TL."],
    });
  });

  it("rounds a half kuruş away from zero", () => {
    expect(bilirkisi(50, k(1_000), k(333))).toEqual({
      ok: true,
      deger: 1_167,
      adimlar: ["Taban ücret 10,00 TL.", "0,5 saat × 3,33 TL = 1,67 TL.", "Toplam 11,67 TL."],
    });
  });

  it("refuses the hours before a missing table", () => {
    expect(bilirkisi(0, k(150_000), k(25_000))).toEqual({ ok: false, kod: "saat_gecersiz" });
    expect(bilirkisi(null, undefined, undefined)).toEqual({ ok: false, kod: "saat_gecersiz" });
    expect(bilirkisi(1.5, k(1_000), k(333))).toEqual({ ok: false, kod: "saat_gecersiz" });
    expect(bilirkisi(600, undefined, k(25_000))).toEqual({
      ok: false,
      kod: "resmi_deger_yok",
      p: { tablo: "Bilirkişi ücreti" },
    });
  });
});

describe("gecikmeZammi", () => {
  it("applies the monthly rate for each month, once", () => {
    expect(gecikmeZammi(k(10_000_000), 5, "6183", 4_500)).toEqual({
      ok: true,
      deger: 2_250_000,
      adimlar: ["6183 aylık oran %4,5, 5 ay.", "100.000,00 TL üzerinden %22,5 = 22.500,00 TL."],
    });
  });

  it("rounds 15,015 kuruş down to 15", () => {
    expect(gecikmeZammi(k(1_001), 1, "5510", 1_500)).toEqual({
      ok: true,
      deger: 15,
      adimlar: ["5510 aylık oran %1,5, 1 ay.", "10,01 TL üzerinden %1,5 = 0,15 TL."],
    });
  });

  it("refuses the amount and the month before a missing rate", () => {
    expect(gecikmeZammi(k(0), 3, "6183", 4_500)).toEqual({ ok: false, kod: "tutar_gecersiz" });
    expect(gecikmeZammi(k(0), 0, "6183", undefined)).toEqual({ ok: false, kod: "tutar_gecersiz" });
    expect(gecikmeZammi(k(10_000_000), 0, "6183", 4_500)).toEqual({ ok: false, kod: "ay_gecersiz" });
    expect(gecikmeZammi(k(10_000_000), 1.2, "VUK", 4_500)).toEqual({ ok: false, kod: "ay_gecersiz" });
    expect(gecikmeZammi(k(10_000_000), 5, "VUK", undefined)).toEqual({
      ok: false,
      kod: "resmi_deger_yok",
      p: { tablo: "Gecikme zammı", deger: "VUK aylık oran" },
    });
  });
});

describe("infaz", () => {
  it("answers in hundredths of a month", () => {
    const sonuc = infaz(36, 50_000);
    expect(sonuc).toEqual({
      ok: true,
      deger: 1_800,
      adimlar: [
        "Ceza 36 ay. Koşullu salıverilme oranı %50.",
        "Oran suçun türüne bağlıdır. Denetimli serbestlik ayrıdır.",
        "Koşullu salıverilme 18,00 ay.",
      ],
    });
    if (sonuc.ok) {
      expect(sonuc.adimlar.join(" ")).toContain("suçun türüne");
      expect(sonuc.adimlar.join(" ")).toContain("Denetimli serbestlik");
    }
  });

  it("rounds 66,667 hundredths to 67", () => {
    expect(infaz(1, 66_667)).toMatchObject({ ok: true, deger: 67 });
  });

  it("refuses the term before a missing rate", () => {
    expect(infaz(0, 50_000)).toEqual({ ok: false, kod: "ay_gecersiz" });
    expect(infaz(1.5, undefined)).toEqual({ ok: false, kod: "ay_gecersiz" });
    expect(infaz(36, undefined)).toEqual({
      ok: false,
      kod: "resmi_deger_yok",
      p: { tablo: "İnfaz · koşullu salıverilme" },
    });
  });
});

describe("asgariUcret", () => {
  it("shows a wage above the minimum and the kıdem ceiling", () => {
    expect(asgariUcret(k(3_000_000), k(2_200_000), k(5_000_000))).toEqual({
      ok: true,
      deger: { fark: 800_000, kidemTavani: 5_000_000 },
      adimlar: [
        "Brüt ücret 30.000,00 TL. Asgari ücret 22.000,00 TL. Fark 8.000,00 TL üzerinde.",
        "Kıdem tazminatı tavanı 50.000,00 TL.",
      ],
    });
  });

  it("says when the wage is under the minimum and the ceiling is absent", () => {
    expect(asgariUcret(k(2_000_000), k(2_200_000))).toEqual({
      ok: true,
      deger: { fark: -200_000, kidemTavani: null },
      adimlar: [
        "Brüt ücret 20.000,00 TL. Asgari ücret 22.000,00 TL. Fark 2.000,00 TL altında; yasal alt sınırın altında kalıyor.",
        "Kıdem tazminatı tavanı tabloda yok.",
      ],
    });
  });

  it("calls a zero difference above the minimum", () => {
    const sonuc = asgariUcret(k(2_200_000), k(2_200_000));
    expect(sonuc.ok).toBe(true);
    if (!sonuc.ok) return;
    expect(sonuc.deger.fark).toBe(0);
    expect(sonuc.adimlar[0]).toContain("0,00 TL üzerinde");
  });

  it("refuses the wage before a missing minimum", () => {
    expect(asgariUcret(k(0), k(2_200_000))).toEqual({ ok: false, kod: "tutar_gecersiz" });
    expect(asgariUcret(k(10.5), undefined)).toEqual({ ok: false, kod: "tutar_gecersiz" });
    expect(asgariUcret(k(3_000_000), undefined)).toEqual({
      ok: false,
      kod: "resmi_deger_yok",
      p: { tablo: "Asgari ücret" },
    });
    expect(asgariUcret(k(3_000_000), k(2_200_000), k(1.5))).toEqual({ ok: false, kod: "tutar_gecersiz" });
  });
});
