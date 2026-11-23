import { describe, expect, it } from "vitest";
import { kur } from "../oturum/sahteKur";
import { resmiGirdiKur } from "./resmiGirdi";

describe("resmiGirdiKur", () => {
  it("the calculators read what the office saved, in the typed forms they already take", async () => {
    const { o } = await kur();
    expect(o.al().magaza && resmiGirdiKur(o.al().magaza as never)).toEqual({});
    await o.komut("resmiTabloSatirEkle", { komutId: "r1", tablo: "aaut", a: "Maktu asgari ücret", b: "20.000,00" });
    await o.komut("resmiTabloSatirEkle", { komutId: "r2", tablo: "aaut", a: "Nispi oran", b: "6,5" });
    await o.komut("resmiTabloSatirEkle", { komutId: "r3", tablo: "yasal-faiz", a: "01.01.2026", b: "24" });
    const g = resmiGirdiKur(o.al().magaza as never);
    expect(g).toMatchObject({ aautMaktu: "20.000,00", aautOran: "6,5", yasalSatirlar: [{ gun: "01.01.2026", oran: "24" }] });
    expect(g.arbAsgari).toBeUndefined();
  });
});
