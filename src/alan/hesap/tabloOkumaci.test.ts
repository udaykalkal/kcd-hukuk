import { describe, expect, it } from "vitest";
import { sahteTabloDeposu } from "./sahteTablolar";
import { tabloOkumaci } from "./tabloOkumaci";

const TAM = (satirlar: Record<string, { a: string; b: number }[]>) => sahteTabloDeposu(satirlar);

describe("20-K-03: the one table reader", () => {
  it("a single value answers on any day, as the undated row", () => {
    const o = tabloOkumaci(sahteTabloDeposu(), "2026-11-23");
    expect(o.deger("kdv-oranlari", "Genel KDV oranı")).toBe(20_000);
    expect(o.metin("kdv-oranlari", "1999-05-05", "Genel KDV oranı")).toBe("20");
    expect(o.okumalar()).toContainEqual({ tablo: "kdv-oranlari", gun: "2026-11-23", alan: "Genel KDV oranı", bas: "0001-01-01", deger: 20_000 });
  });

  it("a period table answers by the day it is asked; after the last period it says nothing", () => {
    const o = tabloOkumaci(sahteTabloDeposu(), "2026-11-23");
    expect(o.metin("kidem-tavani", "2026-03-01", "Kıdem tazminatı tavanı")).toBe("64.948,77");
    expect(o.metin("kidem-tavani", "2026-09-01", "Kıdem tazminatı tavanı")).toBe("70.000,00");
    expect(o.metin("kidem-tavani", "2031-01-01", "Kıdem tazminatı tavanı")).toBeUndefined();
    expect(o.okumalar().filter((x) => x.tablo === "kidem-tavani").map((x) => x.bas)).toEqual(["2026-01-01", "2026-07-01"]);
  });

  it("a yearly tariff is asked by a day of its year and never falls back to another year", () => {
    const o = tabloOkumaci(sahteTabloDeposu(), "2026-11-23");
    expect(o.metin("gelir-vergisi", "2026-01-01", "1. dilim oranı")).toBe("15");
    expect(o.metin("gelir-vergisi", "2027-01-01", "1. dilim oranı")).toBeUndefined();
    expect(o.metin("gelir-vergisi", "2024-01-01", "1. dilim oranı")).toBeUndefined();
  });

  it("a rate series is read whole and recorded once, at the calculation day", () => {
    const o = tabloOkumaci(sahteTabloDeposu(), "2026-11-23");
    expect(o.oranlar("yasal-faiz").length).toBeGreaterThan(1);
    expect(o.oranlar("yasal-faiz")).toEqual(o.oranlar("yasal-faiz"));
    expect(o.okumalar().filter((x) => x.tablo === "yasal-faiz")).toHaveLength(1);
    expect(o.satirMetinleri("yasal-faiz")?.split("\n")[0]).toMatch(/^\d{2}\.\d{2}\.\d{4} \S+$/);
    expect(o.oranlar("kdv-oranlari")).toEqual([]);
  });

  it("the twelve monthly minimum wages come only when every month lies inside one period", () => {
    const o = tabloOkumaci(sahteTabloDeposu(), "2026-11-23");
    expect(o.aylikAsgari("2026")?.length).toBe(12);
    expect(o.aylikAsgari("2024")).toBeNull();
    const eksik = tabloOkumaci(TAM({ "asgari-ucret": [{ a: "2026-01-01 – 2026-06-30", b: 100_000 }, { a: "2026-08-01 – 2026-12-31", b: 200_000 }] }), "2026-11-23");
    expect(eksik.aylikAsgari("2026")).toBeNull();
  });

  it("the table the office has not entered says nothing and records nothing", () => {
    const o = tabloOkumaci(TAM({ harclar: [] }), "2026-11-23");
    expect(o.deger("harclar", "Maktu karar ve ilam harcı")).toBeUndefined();
    expect(o.okumalar().filter((x) => x.tablo === "harclar")).toEqual([]);
  });

  it("the expert-fee row comes with its own source and tells a clash from a gap", () => {
    const o = tabloOkumaci(sahteTabloDeposu(), "2026-11-23");
    expect(o.bilirkisiSatiri("Asliye hukuk mahkemeleri", "2026-05-05")).toMatchObject({ durum: "var", kaynak: "sahte tarife" });
    expect(o.bilirkisiSatiri("Asliye hukuk mahkemeleri", "2031-05-05")).toEqual({ durum: "yok" });
  });
});
