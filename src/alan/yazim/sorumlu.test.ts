import { describe, expect, it } from "vitest";
import { alanYaz, sorumluKisa } from "./index";

describe("sorumluKisa: the four lawyers written many ways", () => {
  const ekip = [
    { kisa: "AD", ad: "Asena Doğan Kalkal" },
    { kisa: "ŞK", ad: "Şelen Kolan İmir" },
    { kisa: "GCB", ad: "Gökçe Coşkuner Bayram" },
    { kisa: "AB", ad: "Ahmet Bulut" },
  ];
  it.each([
    ["Asena", "AD"],
    ["Gökçe", "GCB"],
    ["Gokce", "GCB"],
    ["Ahmet", "AB"],
    ["Şelen", "ŞK"],
    ["Selen", "ŞK"],
    ["SELEN", "ŞK"],
    ["Av. Asena Doğan", "AD"],
    ["Avukat Gökçe Bayram", "GCB"],
    ["Stj. Ahmet Bulut", "AB"],
    ["Stajyer Selen", "ŞK"],
    ["Gökçe Coşkuner", "GCB"],
    ["ASENA KALKAL", "AD"],
    ["sk", "ŞK"],
    ["Selen İmir", "ŞK"],
  ])("%j → %s", (g, b) => {
    const r = sorumluKisa(g, ekip);
    expect(r?.deger).toBe(b);
    expect(r?.soru).toBeUndefined();
  });
  it("two members fitting is a question naming both", () => {
    const r = sorumluKisa("Ahmet", [...ekip, { kisa: "AY", ad: "Ahmet Yılmaz" }]);
    expect(r?.soru).toMatch(/AB, AY/);
    expect(r?.deger).toBe("Ahmet");
  });
  it("the field rule gives the short name, or the question", () => {
    expect(alanYaz("gorev", "sorumlu", "Av. Asena", { ekip })).toMatchObject({ deger: "AD", degisti: true });
    expect(alanYaz("gorev", "sorumlu", "Ahmet", { ekip: [...ekip, { kisa: "AY", ad: "Ahmet Yılmaz" }] })).toMatchObject({ deger: "Ahmet", birakildi: "ekipBirdenCok" });
    expect(alanYaz("gorev", "sorumlu", "Zeynep", { ekip })).toMatchObject({ deger: "Zeynep", birakildi: "ekipDisi" });
  });
});
