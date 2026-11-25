import { describe, expect, it } from "vitest";
import type { Magaza } from "./baglan";
import { denemeGizle } from "./deneme";
import { kur } from "./sahteKur";

const tablo = (m: Magaza, rol: string, tur: string) => m.dosyalar[rol]?.tablolar.find((t) => t.sekme.tur === tur)?.okuma?.kayitlar ?? [];

/** The fake office store with one test dosya added in DAVALAR and one hearing tied to it. */
async function denemeli(goster = false): Promise<Magaza> {
  const { o } = await kur();
  const m = structuredClone(o.al().magaza as Magaza);
  const dava = m.dosyalar.dosya?.tablolar.find((t) => t.sekme.tur === "DAVALAR")?.okuma;
  const durusma = m.dosyalar.durusma?.tablolar.find((t) => t.sekme.tur === "DURUSMALAR")?.okuma;
  if (!dava?.kayitlar[0] || !durusma?.kayitlar[0]) throw new Error("fixture");
  dava.kayitlar.push({ ...structuredClone(dava.kayitlar[0]), kayitNo: "D-9001" });
  durusma.kayitlar.push({ ...structuredClone(durusma.kayitlar[0]), kayitNo: "H-9001", alanlar: { ...structuredClone(durusma.kayitlar[0].alanlar), dosya: { ham: "D-9001", deger: "D-9001", ok: true } } });
  if (goster && m.baglanti) m.baglanti.ayarlar.denemeKayitlariGoster = true;
  return m;
}

describe("deneme kayıtları ekrandan gizlenir", () => {
  it("test dosya and its hearing are left out of the screens' view; the rest stays", async () => {
    const m = await denemeli();
    const g = denemeGizle(m) as Magaza;
    expect(tablo(m, "dosya", "DAVALAR").some((k) => k.kayitNo === "D-9001")).toBe(true);
    expect(tablo(g, "dosya", "DAVALAR").some((k) => k.kayitNo === "D-9001")).toBe(false);
    expect(tablo(g, "durusma", "DURUSMALAR").some((k) => k.kayitNo === "H-9001")).toBe(false);
    expect(tablo(g, "dosya", "DAVALAR").length).toBe(tablo(m, "dosya", "DAVALAR").length - 1);
    expect(tablo(g, "durusma", "DURUSMALAR").length).toBeGreaterThan(0);
  });
  it("the setting shows them again, and the same store gives the same view object", async () => {
    const m = await denemeli(true);
    expect(denemeGizle(m)).toBe(m);
    const n = await denemeli();
    expect(denemeGizle(n)).toBe(denemeGizle(n));
  });
  it("null stays null", () => {
    expect(denemeGizle(null)).toBeNull();
  });
});
