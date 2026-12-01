import { describe, expect, it } from "vitest";
import { baslangicSecimi, secimEksik, SECIM_ISTEGI } from "./baglamSecimi";

describe("context contract of the forms", () => {
  it("starts on the open record, and on nothing when there is none", () => {
    expect(baslangicSecimi("M-0042")).toBe("M-0042");
    expect(baslangicSecimi(" D-0009 ")).toBe("D-0009");
    expect(baslangicSecimi(undefined)).toBe("");
    expect(baslangicSecimi(null)).toBe("");
    expect(baslangicSecimi("")).toBe("");
  });
  it("names the missing choice in plain words and is silent once chosen", () => {
    expect(secimEksik("muvekkil", "")).toBe("Müvekkil seçin.");
    expect(secimEksik("dosya", undefined)).toBe("Dosya seçin.");
    expect(secimEksik("muvekkil", "M-0042")).toBe("");
    expect(SECIM_ISTEGI.dosya).toBe("Dosya seçin.");
  });
});
