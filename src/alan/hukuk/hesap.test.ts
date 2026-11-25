import { describe, expect, it } from "vitest";
import type { Kurus } from "../../cekirdek/para";
import { asgariUcret, bilirkisi, yuzdeAl } from "./hesap";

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
