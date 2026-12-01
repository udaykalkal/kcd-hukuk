import { describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "./sahteOfis";
import { sahteOturum } from "./sahteOturum";
import { ofisIzgara } from "./ortak";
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

describe("ofisIzgara · masraf from every year", () => {
  it("returns the expenses of both 2026 and 2027, newest year first, each row tagged with its year", async () => {
    const m = yilEkle(await bagla(), "2027", "Z");
    const g = ofisIzgara(m);
    const masraf = g?.masraf ?? [];
    const yilSutunu = (masraf[0]?.length ?? 1) - 1;
    expect(masraf[0]?.[yilSutunu]).toBe("YIL");
    const yillar = masraf.slice(1).map((s) => s[yilSutunu]);
    expect(new Set(yillar)).toEqual(new Set(["2026", "2027"]));
    expect(yillar.indexOf("2027")).toBeLessThan(yillar.indexOf("2026"));
  });

  it("still returns the 2026 rows alone when only one year exists", async () => {
    const m = await bagla();
    const masraf = ofisIzgara(m)?.masraf ?? [];
    expect(masraf.length).toBeGreaterThan(1);
    expect(new Set(masraf.slice(1).map((s) => s[s.length - 1]))).toEqual(new Set(["2026"]));
  });

  it("the connection report counts the rows of every year", async () => {
    const m = yilEkle(await bagla(), "2027", "Z");
    const bir = baglantiDurumu(await bagla()).masrafRaporu?.okunan ?? 0;
    expect(baglantiDurumu(m).masrafRaporu?.okunan).toBeGreaterThan(bir);
  });
});
