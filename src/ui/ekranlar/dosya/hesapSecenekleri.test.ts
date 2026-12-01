import { describe, expect, it } from "vitest";
import { hesapAdresi, hesapSecenekleri } from "./hesapSecenekleri";

describe("hesapSecenekleri: the calculators that fit a file, at most eight", () => {
  it("an enforcement file gets the enforcement calculators first; every id names a real calculator", () => {
    const r = hesapSecenekleri("icra", { konu: "İlamsız takip" });
    expect(r.map((x) => x.id).slice(0, 3)).toEqual(["icra-dosya", "icra-vekalet", "tahsil-harci"]);
    expect(r.length).toBeLessThanOrEqual(8);
    for (const x of r) expect(x.ad.length).toBeGreaterThan(0);
  });

  it("a lawsuit gets the procedural ones; the subject adds the labour calculators or the rent ones, and never more than eight", () => {
    expect(hesapSecenekleri("dava", { konu: "Alacak" }).map((x) => x.id)).toEqual(["faiz-kismi", "harc", "vekalet", "karsi-vekalet", "gider"]);
    const is = hesapSecenekleri("dava", { konu: "İşçilik alacakları (kıdem, ihbar)" }).map((x) => x.id);
    expect(is).toContain("kidem");
    expect(is.length).toBeLessThanOrEqual(8);
    expect(hesapSecenekleri("dava", { konu: "Kira tespiti ve tahliye" }).map((x) => x.id)).toContain("kirafarki");
  });

  it("an investigation gets the criminal calculators; a mediation file the mediation fee", () => {
    expect(hesapSecenekleri("sorusturma", {}).map((x) => x.id)).toContain("davazamanasimi");
    expect(hesapSecenekleri("arabuluculuk", {}).map((x) => x.id)).toEqual(["arabuluculuk-dilimli", "faiz-kismi"]);
  });

  it("the address opens that calculator with the file", () => {
    expect(hesapAdresi("kidem", "D-0001")).toBe("#hukuk?s=hesap&modul=kidem&dosya=D-0001");
    expect(hesapAdresi("icra-dosya", "İ-0001")).toBe("#hukuk?s=hesap&modul=icra-dosya&dosya=%C4%B0-0001");
  });
});
