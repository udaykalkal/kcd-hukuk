import { describe, expect, it } from "vitest";
import { RESMI_TABLOLAR } from "../alan/hukuk/tablolar";
import { tabloOkuma } from "./hesapModul";
import type { TabloGorunumu } from "./resmiGirdi";

const tanim = (ad: string) => {
  const t = RESMI_TABLOLAR.find((x) => x.ad === ad);
  if (!t) throw new Error(ad);
  return t;
};
const gorunum = (ad: string, satirlar: { a: string; goster: string; b: string }[], z?: string): TabloGorunumu => ({
  tanim: tanim(ad),
  durum: "Kayıtlı",
  satirlar,
  elle: z ? { kim: "AK", z } : null,
  gecmis: [],
  bozuk: false,
});

describe("the tables as the calculators read them", () => {
  const okuma = tabloOkuma([
    gorunum("harclar", [{ a: "Karar ve ilam harcı oranı", goster: "Karar ve ilam harcı oranı", b: "6,831" }, { a: "Başvurma harcı · asliye ve idare", goster: "Başvurma harcı · asliye ve idare", b: "1.234,50" }], "23.11.2026 14:00"),
    gorunum("gecikme-zammi-donem", [{ a: "2025-11-13", goster: "13.11.2025", b: "3,7" }]),
  ]);
  it("reads a rate as yüzde binde and an amount as kuruş", () => {
    expect(okuma.deger("harclar", "Karar ve ilam harcı oranı")).toBe(6831);
    expect(okuma.deger("harclar", "Başvurma harcı · asliye ve idare")).toBe(123_450);
  });
  it("reads a dated rate table and the day a table was marked current", () => {
    expect(okuma.oranlar("gecikme-zammi-donem")).toEqual([{ a: "2025-11-13", b: 3700 }]);
    expect(okuma.tarih("harclar")).toBe("2026-11-23");
    expect(okuma.tarih("gecikme-zammi-donem")).toBeNull();
  });
  it("a value or table that is not there is nothing, and not connected is empty", () => {
    expect(okuma.deger("harclar", "Temyiz başvurma harcı")).toBeUndefined();
    expect(okuma.deger("aaut-maktu", "Yargıtay")).toBeUndefined();
    expect(tabloOkuma(null).oranlar("yasal-faiz")).toEqual([]);
    expect(tabloOkuma(null).deger("harclar", "Başvurma harcı · asliye ve idare")).toBeUndefined();
  });
});
