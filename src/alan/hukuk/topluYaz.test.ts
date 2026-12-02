import { describe, expect, it } from "vitest";
import { baglam, type SahteSecenek } from "../dosya/sahteDepo";
import type { KomutSonuc } from "../ortak";
import { bindeYuzde, resmiTabloTopluYaz, topluSatirlariOku, yuzdeBinde } from "./tablolar";

const ayar = (ad: string, j: unknown): SahteSecenek => ({ ayar: [{ anahtar: `resmiTablo.${ad}`, deger: JSON.stringify(j) }] });
const yazilan = (r: KomutSonuc): { satirlar: { a: string; b: number }[]; gecmis: { ne: string }[] } => {
  if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${JSON.stringify(r)}`);
  const a = r.plan.adimlar[0];
  if (a?.tur === "ekle") return JSON.parse(String(a.degerler.deger));
  if (a?.tur === "yaz") return JSON.parse(String(a.hucreler.find((h) => h.alan === "deger")?.sonra));
  throw new Error("no step");
};

describe("20-K-10: the exact per-mille helper", () => {
  it("‰68,31 is %6,831, exactly, and back", () => {
    expect(bindeYuzde("68,31")).toBe("6,831");
    expect(bindeYuzde("68.31")).toBe("6,831");
    expect(bindeYuzde("5")).toBe("0,5");
    expect(bindeYuzde("0,5")).toBe("0,05");
    expect(bindeYuzde("100")).toBe("10");
    expect(bindeYuzde("9,48")).toBe("0,948");
    expect(bindeYuzde("68,311")).toBeNull();
    expect(bindeYuzde("abc")).toBeNull();
    expect(yuzdeBinde("6,831")).toBe("68,31");
    expect(yuzdeBinde("0,948")).toBe("9,48");
    expect(yuzdeBinde("24")).toBe("240");
  });
});

describe("20-K-10: bulk rows in one command", () => {
  it("pasted rows are parsed by tab, semicolon or the last space", () => {
    expect(topluSatirlariOku("Genel KDV oranı\t20\n1. indirimli KDV oranı;10\n\nBaşka 1")).toEqual([{ a: "Genel KDV oranı", b: "20" }, { a: "1. indirimli KDV oranı", b: "10" }, { a: "Başka", b: "1" }]);
  });

  it("many rows are written in one plan, one history line each", () => {
    const r = resmiTabloTopluYaz(baglam({}), { komutId: "k", tablo: "kdv-oranlari", satirlar: [{ a: "Genel KDV oranı", b: "20" }, { a: "1. indirimli KDV oranı", b: "10" }, { a: "2. indirimli KDV oranı", b: "1" }] });
    const j = yazilan(r);
    expect(j.satirlar).toEqual([{ a: "Genel KDV oranı", b: 20000 }, { a: "1. indirimli KDV oranı", b: 10000 }, { a: "2. indirimli KDV oranı", b: 1000 }]);
    expect(j.gecmis).toHaveLength(3);
    if (r.durum === "plan") expect(r.plan.adimlar).toHaveLength(1);
  });

  it("per mille figures are read exactly when asked", () => {
    const j = yazilan(resmiTabloTopluYaz(baglam({}), { komutId: "k", tablo: "harclar", birim: "binde", satirlar: [{ a: "Karar ve ilam harcı oranı", b: "68,31" }, { a: "Maktu karar ve ilam harcı", b: "732,00" }] }));
    expect(j.satirlar).toEqual([{ a: "Karar ve ilam harcı oranı", b: 6831 }, { a: "Maktu karar ve ilam harcı", b: 73200 }]);
  });

  it("one wrong row: nothing is written and the answer names the row", () => {
    const r = resmiTabloTopluYaz(baglam({}), { komutId: "k", tablo: "kdv-oranlari", satirlar: [{ a: "Genel KDV oranı", b: "20" }, { a: "Yok böyle", b: "10" }, { a: "2. indirimli KDV oranı", b: "1" }] });
    expect(r).toMatchObject({ durum: "reddedildi", kod: "deger_adi_yok", p: { satir: "2", anahtar: "Yok böyle" } });
  });

  it("a row that is already stored, or repeated in the paste, is a conflict: nothing is written", () => {
    const var_ = ayar("kdv-oranlari", { v: 1, satirlar: [{ a: "Genel KDV oranı", b: 20000 }], elle: null, gecmis: [] });
    expect(resmiTabloTopluYaz(baglam(var_), { komutId: "k", tablo: "kdv-oranlari", satirlar: [{ a: "1. indirimli KDV oranı", b: "10" }, { a: "Genel KDV oranı", b: "18" }] })).toMatchObject({ durum: "reddedildi", kod: "satir_var", p: { satir: "2" } });
    expect(resmiTabloTopluYaz(baglam({}), { komutId: "k", tablo: "kdv-oranlari", satirlar: [{ a: "Genel KDV oranı", b: "20" }, { a: "Genel KDV oranı", b: "18" }] })).toMatchObject({ durum: "reddedildi", kod: "satir_var", p: { satir: "2" } });
  });

  it("a whole next-year tariff in yearly rows, and overlapping dated rows of one value are a conflict", () => {
    const j = yazilan(resmiTabloTopluYaz(baglam({}), { komutId: "k", tablo: "kdv-oranlari", satirlar: [{ a: "2027 · Genel KDV oranı", b: "20" }, { a: "2027 · 1. indirimli KDV oranı", b: "10" }] }));
    expect(j.satirlar.map((s) => s.a)).toEqual(["2027 · Genel KDV oranı", "2027 · 1. indirimli KDV oranı"]);
    const dated = resmiTabloTopluYaz(baglam({}), { komutId: "k", tablo: "tanik-ucreti", satirlar: [{ a: "2027-01-01 – 2027-06-30 · Günlük ücret · alt sınır", b: "130" }, { a: "2027-06-01 – 2027-12-31 · Günlük ücret · alt sınır", b: "140" }] });
    expect(dated).toMatchObject({ durum: "reddedildi", kod: "satir_var", p: { satir: "2" } });
  });

  it("nothing at all, an unknown table and a table of the program's own data are refused", () => {
    expect(resmiTabloTopluYaz(baglam({}), { komutId: "k", tablo: "kdv-oranlari", satirlar: [] })).toMatchObject({ kod: "zorunlu_alan" });
    expect(resmiTabloTopluYaz(baglam({}), { komutId: "k", tablo: "yok", satirlar: [{ a: "x", b: "1" }] })).toMatchObject({ kod: "tablo_yok" });
    expect(resmiTabloTopluYaz(baglam({}), { komutId: "k", tablo: "adli-tatil", satirlar: [{ a: "01.01.2027", b: "1" }] })).toMatchObject({ kod: "tablo_salt_okunur" });
  });
});
