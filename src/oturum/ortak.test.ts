import { describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "./sahteOfis";
import { sahteOturum } from "./sahteOturum";
import { ofisFotografi, ofisIzgara, fotografKurulumSayisi } from "./ortak";
import { baglantiDurumu } from "./durum";
import type { Magaza } from "./baglan";

async function bagla(): Promise<Magaza> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  return t.oturum.al().magaza as Magaza;
}

/** A copy of the 2026 expense file under another year: same tabs, its own rows marked so they can be told apart. */
function yilEkle(m: Magaza, yil: string, isaret: string): Magaza {
  const kaynak = m.dosyalar["masraf:2026"];
  const kopya = structuredClone(kaynak);
  if (!kopya) throw new Error("the fake office has no masraf:2026");
  kopya.rol = `masraf:${yil}`;
  for (const t of kopya.tablolar) t.ham = (t.ham ?? []).map((s, i) => (i === 0 ? s : s.map((h) => (typeof h === "string" && /^M-\d+/.test(h) ? `${isaret}${h}` : h))));
  return { ...m, dosyalar: { ...m.dosyalar, [`masraf:${yil}`]: kopya } };
}

describe("ofisFotografi · masraf from every year", () => {
  it("returns the expenses of both 2026 and 2027, newest year first, each row tagged with its year", async () => {
    const m = yilEkle(await bagla(), "2027", "Z");
    const g = ofisFotografi(m);
    const masraf = g?.masraf ?? [];
    const yilSutunu = (masraf[0]?.length ?? 1) - 1;
    expect(masraf[0]?.[yilSutunu]).toBe("YIL");
    const yillar = masraf.slice(1).map((s) => s[yilSutunu]);
    expect(new Set(yillar)).toEqual(new Set(["2026", "2027"]));
    expect(yillar.indexOf("2027")).toBeLessThan(yillar.indexOf("2026"));
  });

  it("still returns the 2026 rows alone when only one year exists", async () => {
    const m = await bagla();
    const masraf = ofisFotografi(m)?.masraf ?? [];
    expect(masraf.length).toBeGreaterThan(1);
    expect(new Set(masraf.slice(1).map((s) => s[s.length - 1]))).toEqual(new Set(["2026"]));
  });

  it("the connection report counts the rows of every year", async () => {
    const m = yilEkle(await bagla(), "2027", "Z");
    const bir = baglantiDurumu(await bagla()).masrafRaporu?.okunan ?? 0;
    expect(baglantiDurumu(m).masrafRaporu?.okunan).toBeGreaterThan(bir);
  });
});

describe("ofisFotografi · one cached office picture (C-3.1)", () => {
  it("gives the very same picture object for the same store object", async () => {
    const m = await bagla();
    const a = ofisFotografi(m);
    expect(a).not.toBeNull();
    expect(ofisFotografi(m)).toBe(a);
  });

  it("builds the picture once for a 50-row list", async () => {
    const m = await bagla();
    const once = fotografKurulumSayisi();
    for (let i = 0; i < 50; i++) ofisFotografi(m);
    expect(fotografKurulumSayisi() - once).toBe(1);
  });

  it("does not go stale: a new store object gives a new picture built from the new store", async () => {
    const m = await bagla();
    const a = ofisFotografi(m);
    const yeni = yilEkle(m, "2027", "Z");
    const b = ofisFotografi(yeni);
    expect(b).not.toBe(a);
    expect(a?.masrafYillari).toEqual([2026]);
    expect(b?.masrafYillari).toEqual([2027, 2026]);
    expect(ofisFotografi(m)).toBe(a);
  });

  it("is null before a connection", () => {
    expect(ofisFotografi(null)).toBeNull();
  });

  it("holds the retired set as a Set and the finished hearings apart from the live ones", async () => {
    const f = ofisFotografi(await bagla());
    expect(f?.emekli).toBeInstanceOf(Set);
    expect(Array.isArray(f?.bitenDurusmalar)).toBe(true);
  });

  it("keeps ofisIzgara as an alias: same field names, retired numbers still an array, same object per store", async () => {
    const m = await bagla();
    const g = ofisIzgara(m);
    const f = ofisFotografi(m);
    expect(ofisIzgara(m)).toBe(g);
    expect(g?.davalar).toBe(f?.davalar);
    expect(g?.masraf).toBe(f?.masraf);
    expect(Array.isArray(g?.emekli)).toBe(true);
    expect([...(g?.emekli ?? [])].sort()).toEqual([...(f?.emekli ?? [])].sort());
    expect(ofisIzgara(null)).toBeNull();
  });
});
