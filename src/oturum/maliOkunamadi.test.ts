import { describe, expect, it } from "vitest";
import { maliGorunumu } from "./maliVeri";
import { TUR } from "../sema/tur";
import { kur } from "./sahteKur";

describe("okunamayan anlaşma tablosu (2.22 büro)", () => {
  it("R-15 / R-40b: a failed agreements tab is distinguishable from an empty one in maliGorunumu", async () => {
    const { o } = await kur();
    const m = o.al().magaza;
    if (!m) throw new Error("no store");
    const gelir = m.dosyalar.gelir;
    if (!gelir) throw new Error("no gelir");
    const bozuk = { ...m, dosyalar: { ...m.dosyalar, gelir: { ...gelir, tablolar: gelir.tablolar.map((t) => (t.sekme.tur === TUR.anlasma ? { ...t, okuma: null, hata: "okunamadi" } : t)) } } } as typeof m;
    expect(gelir.tablolar.some((t) => t.sekme.tur === TUR.anlasma)).toBe(true);
    const a = maliGorunumu(m, { bugun: "2026-12-03" });
    const b = maliGorunumu(bozuk, { bugun: "2026-12-03" });
    expect(a.anlasmalar).toEqual([]);
    // the page must be able to tell "no agreement" from "not read": any extra signal in the view model
    expect(JSON.stringify(b)).not.toEqual(JSON.stringify(a));
  });
});
