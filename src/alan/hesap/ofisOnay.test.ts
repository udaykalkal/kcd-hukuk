import { describe, expect, it } from "vitest";
import { HESAP_MODULLERI } from "./dizin";
import { DIGER_HESAPLAR } from "./digerIndeks";
import { IS_CEZA_HESAPLARI } from "./isCezaIndeks";
import { eksikRakamlar, onayHaritasi, onayKalemleri, onaylandiMi, sayilar, suz, gecmisOku } from "./ofisOnay";

const K = { kim: "AY", zaman: "2026-11-26T10:00:00Z" };

describe("onayKalemleri", () => {
  const liste = onayKalemleri();
  it("has one row for every calculator and the deadline families, with stable unique ids", () => {
    const hesaplar = [...HESAP_MODULLERI, ...IS_CEZA_HESAPLARI, ...DIGER_HESAPLAR];
    for (const h of hesaplar) expect(liste.find((k) => k.id === h.id)?.ad).toBe(h.ad);
    expect(new Set(liste.map((k) => k.id)).size).toBe(liste.length);
    expect(liste.filter((k) => k.id.startsWith("sure:")).length).toBeGreaterThanOrEqual(5);
    for (const id of ["bilirkisi","asgari","sgkrucu","paydevri"]) expect(liste.some(k=>k.id===id)).toBe(true);
    expect(liste.length).toBe(2 + 3 + hesaplar.length + liste.filter((k) => k.id.startsWith("sure:")).length);
  });
  it("every row says what to check and what the calculator works out", () => {
    for (const k of liste) {
      expect(k.kontrol.length).toBeGreaterThan(10);
      expect(k.ne.length).toBeGreaterThan(5);
    }
  });
  it("the rows that need a figure name their Resmî tablolar tables", () => {
    for (const id of ["vekalet", "karsi-vekalet", "icra-vekalet", "kamu-gecikme", "vergigecikme", "kidem", "veraset", "kdv", "serbestmeslek", "gelirvergisi", "damga", "harc"]) {
      expect(liste.find((k) => k.id === id)?.rakam.length, id).toBeGreaterThan(0);
    }
    expect(liste.find((k) => k.id === "ihbar")?.rakam).toEqual([]);
  });
});

describe("onayHaritasi, gecmisOku", () => {
  it("reads a map and drops anything that is not a { kim, zaman } entry", () => {
    expect(onayHaritasi({ kidem: K, kotu: { kim: "" }, x: 3 })).toEqual({ kidem: K });
    expect(onayHaritasi(undefined)).toEqual({});
    expect(onayHaritasi([1])).toEqual({});
  });
  it("reads the history, newest first, at most 200", () => {
    const l = Array.from({ length: 250 }, (_, i) => ({ id: `a${i}`, ne: "onay", kim: "AY", zaman: "z" }));
    const g = gecmisOku(l);
    expect(g).toHaveLength(200);
    expect(g[0]?.id).toBe("a249");
    expect(gecmisOku("x")).toEqual([]);
  });
  it("onaylandiMi", () => {
    expect(onaylandiMi({ fazlamesai: K }, "fazlamesai")).toBe(true);
    expect(onaylandiMi({ fazlamesai: K }, "haftatatili")).toBe(false);
    // 20-K-15: kidem changed in 2.20 (the adder), so the same approval of 26.11.2026 does not count for it
    expect(onaylandiMi({ kidem: K }, "kidem")).toBe(false);
  });
});

describe("eksikRakamlar (the un-approvable rule)", () => {
  const kidem = onayKalemleri().find((k) => k.id === "kidem")!;
  const ihbar = onayKalemleri().find((k) => k.id === "ihbar")!;
  it("lists the tables that hold no figure yet", () => {
    expect(eksikRakamlar(kidem, () => false).length).toBeGreaterThan(0);
    expect(eksikRakamlar(kidem, () => true)).toEqual([]);
  });
  it("a row without a figure is always ready", () => {
    expect(eksikRakamlar(ihbar, () => false)).toEqual([]);
  });
});

describe("suz and sayilar", () => {
  const liste = onayKalemleri();
  it("counts approved and waiting once", () => {
    expect(sayilar(liste, { fazlamesai: K, haftatatili: K })).toEqual({ onayli: 2, bekleyen: liste.length - 2 });
  });
  it("searches the name, the group and the check line, ignoring Turkish capitals", () => {
    const r = suz(liste, {}, { sorgu: "KIDEM", yalnizBekleyen: false });
    expect(r.some((k) => k.id === "kidem")).toBe(true);
    expect(r.length).toBeLessThan(liste.length);
    expect(suz(liste, {}, { sorgu: "zzzz yok", yalnizBekleyen: false })).toEqual([]);
  });
  it("'Yalnız bekleyenler' hides the approved ones", () => {
    const r = suz(liste, { fazlamesai: K }, { sorgu: "", yalnizBekleyen: true });
    expect(r.some((k) => k.id === "fazlamesai")).toBe(false);
    expect(r.length).toBe(liste.length - 1);
  });
});
