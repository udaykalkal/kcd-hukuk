import { describe, expect, it } from "vitest";
import { trKarsilastir, trSirala } from "./sirala";

describe("Turkish order", () => {
  it("puts Ü between U and V, Ç after C, İ after I", () => {
    expect(trSirala(["VEDAT", "ÜMİT", "UĞUR"], (x) => x)).toEqual(["UĞUR", "ÜMİT", "VEDAT"]);
    expect(trSirala(["Çelik", "Cengiz", "Dilek"], (x) => x)).toEqual(["Cengiz", "Çelik", "Dilek"]);
    expect(trSirala(["İsmail", "Irmak", "Jale"], (x) => x)).toEqual(["Irmak", "İsmail", "Jale"]);
  });
  it("reads numbers by value and ignores case", () => {
    expect(trSirala(["D-0010", "D-0009"], (x) => x)).toEqual(["D-0009", "D-0010"]);
    expect(trSirala(["D-10", "D-9"], (x) => x)).toEqual(["D-9", "D-10"]);
    expect(trKarsilastir("ahmet", "AHMET")).toBe(0);
    expect(trKarsilastir("ayşe", "AYŞE")).toBe(0);
    expect(trKarsilastir("ışık", "IŞIK")).toBe(0);
  });
  it("does not change the list it was given", () => {
    const l = ["b", "a"];
    trSirala(l, (x) => x);
    expect(l).toEqual(["b", "a"]);
  });
});
