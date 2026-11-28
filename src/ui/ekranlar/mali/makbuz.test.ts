import { describe, expect, it } from "vitest";
import { makbuzAlanlari } from "./makbuz";

describe("makbuzAlanlari", () => {
  it("offers the amounts largest first and the first day that is not ahead", () => {
    const m = "Sayman mutemedi alındısı 05.11.2026\nBaşvurma harcı 615,40 TL\nPeşin harç 1.250,00\nToplam: 1.865,40 TL\nDuruşma 12.01.2027";
    expect(makbuzAlanlari(m, "2026-11-28")).toEqual({ tutarlar: [186_540, 125_000, 61_540], tarih: "2026-11-05" });
  });
  it("takes a whole amount only when it is marked as lira, and never a file or identity number", () => {
    expect(makbuzAlanlari("Dosya 2026/41 No 12345678901 Tutar 750 TL ve 90 ₺", "2026-11-28")).toEqual({ tutarlar: [75_000, 9_000], tarih: "" });
  });
  it("finds nothing in words without money", () => {
    expect(makbuzAlanlari("Okunacak bir tutar yok. 31.02.2026", "2026-11-28")).toEqual({ tutarlar: [], tarih: "" });
  });
});
