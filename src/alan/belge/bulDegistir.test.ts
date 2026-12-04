import { describe, expect, it } from "vitest";
import { bul, degistirilmis, yerineGelen } from "./bulDegistir";

const par = (...m: string[]) => m.map((metin) => ({ metin }));
const yerler = (m: string[], aranan: string) => bul(par(...m), aranan).map((e) => `${e.p}:${m[e.p]!.slice(e.bas, e.son)}`);

describe("2.25 find in the paper, with Turkish letters", () => {
  it("every place in every paragraph, whatever its capitals", () => {
    expect(yerler(["DAVACI vekiliyiz.", "Davacı ile davacının talebi."], "davacı")).toEqual(["0:DAVACI", "1:Davacı", "1:davacı"]);
  });

  it("İ and I are different letters", () => {
    expect(yerler(["İSTANBUL ve istanbul", "ISPARTA"], "istanbul")).toEqual(["0:İSTANBUL", "0:istanbul"]);
    expect(yerler(["ISPARTA ısparta"], "ısparta")).toEqual(["0:ISPARTA", "0:ısparta"]);
    expect(yerler(["ISPARTA"], "isparta")).toEqual([]);
  });

  it("places do not overlap; nothing is found for nothing", () => {
    expect(bul(par("aaaa"), "aa")).toEqual([{ p: 0, bas: 0, son: 2 }, { p: 0, bas: 2, son: 4 }]);
    expect(bul(par("metin"), "")).toEqual([]);
  });
});

describe("2.25 replace", () => {
  it("typed in small letters on both sides, the new word takes the capitals of the one it replaces", () => {
    expect(yerineGelen("DAVACI", "davacı", "davalı")).toBe("DAVALI");
    expect(yerineGelen("Davacı", "davacı", "ihtar eden")).toBe("İhtar eden");
    expect(yerineGelen("davacı", "davacı", "davalı")).toBe("davalı");
  });

  it("capitals the lawyer typed are kept as typed", () => {
    expect(yerineGelen("TL", "TL", "Türk Lirası")).toBe("Türk Lirası");
    expect(yerineGelen("TL", "tl", "Türk Lirası")).toBe("Türk Lirası");
    expect(yerineGelen("ankara", "Ankara", "izmir")).toBe("izmir");
  });

  it("all chosen places change in one pass, the format of the paragraph stays", () => {
    const once = [{ metin: "Davacı geldi, davacı gitti.", hiza: "iki" as const, parcalar: [{ metin: "Davacı", k: true as const }, { metin: " geldi, davacı gitti." }] }, { metin: "başka" }];
    const r = degistirilmis(once, bul(once, "davacı"), "davacı", "davalı")!;
    expect(r.par[0]!.metin).toBe("Davalı geldi, davalı gitti.");
    expect(r.par[0]!.hiza).toBe("iki");
    expect(r.par[0]!.parcalar?.[0]).toEqual({ metin: "Davalı", k: true });
    expect(r.par[1]).toBe(once[1]);
  });

  it("nothing to change gives nothing", () => {
    expect(degistirilmis(par("metin"), [], "a", "b")).toBeNull();
  });
});
