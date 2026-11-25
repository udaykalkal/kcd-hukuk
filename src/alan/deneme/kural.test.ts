import { describe, expect, it } from "vitest";
import { denemeMi, denemeNoMu } from "./kural";

const k = (kayitNo: string, alanlar: Record<string, string | string[]> = {}) => ({
  kayitNo,
  alanlar: Object.fromEntries(Object.entries(alanlar).map(([a, v]) => [a, Array.isArray(v) ? { ham: v.join(", "), deger: v } : { ham: v, deger: v }])),
});

describe("deneme kaydı kuralı", () => {
  it("numbers from 9000 up are test numbers", () => {
    expect(denemeNoMu("D-9000")).toBe(true);
    expect(denemeNoMu("d-9001")).toBe(true);
    expect(denemeNoMu("M-9100")).toBe(true);
    expect(denemeNoMu("D-8999")).toBe(false);
    expect(denemeNoMu("D-0118")).toBe(false);
    expect(denemeNoMu("E-9001")).toBe(false);
    expect(denemeNoMu("")).toBe(false);
  });
  it("a record with a test number of its own is test data", () => {
    expect(denemeMi(k("D-9001"))).toBe(true);
    expect(denemeMi(k("D-0118"))).toBe(false);
  });
  it("anything tied to a test dosya or müvekkil is test data", () => {
    expect(denemeMi(k("T-0001", { dosya: "D-9001" }))).toBe(true);
    expect(denemeMi(k("G-0001", { dosyaNo: "D-9001" }))).toBe(true);
    expect(denemeMi(k("H-0001", { muvekkilNo: "M-9000" }))).toBe(true);
    expect(denemeMi(k("G-0002", { dosyaNo: "D-0118", muvekkilNo: "M-0007" }))).toBe(false);
  });
  it("büro DENEME is test data, any spelling of the case", () => {
    expect(denemeMi(k("D-0200", { buro: ["DENEME"] }))).toBe(true);
    expect(denemeMi(k("D-0200", { buro: "Deneme" }))).toBe(true);
    expect(denemeMi(k("D-0200", { buro: ["KCD", "DENEME"] }))).toBe(true);
    expect(denemeMi(k("D-0200", { buro: ["KCD"] }))).toBe(false);
  });
  it("a long text that only mentions a number is not tied", () => {
    expect(denemeMi(k("N-0001", { not: "bkz. D-9001 örnek" }))).toBe(false);
  });
});
