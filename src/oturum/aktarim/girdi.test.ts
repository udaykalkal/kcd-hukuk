import { describe, expect, it } from "vitest";
import { aktarimKur } from "../../alan/aktarim/kur";
import { aktarimGirdisi } from "../aktarimGirdi";
import { kur } from "../sahteKur";

describe("aktarimGirdisi: the session's own data", () => {
  it("reads every bound table and the connection file's team and offices", async () => {
    const { o } = await kur();
    const m = o.al().magaza;
    if (!m) throw new Error("not bound");
    const g = aktarimGirdisi(m, "2026-11-25");
    expect(g.tablolar.length).toBeGreaterThan(10);
    expect(g.tablolar.some((t) => t.dosya === "dosya" && t.sekme === "DAVALAR" && t.kayitlar.length > 0)).toBe(true);
    expect(g.baglanti.burolar.map((b) => b.kod)).toContain("KCD");
    expect(g.ekip.find((e) => e.kisa === "AY")?.ad).toBe("Ayşe Örnek");
    expect(JSON.stringify(g)).not.toMatch(/"pin"/);
  });

  it("converts the fake office end to end with no change to the session's data", async () => {
    const { o } = await kur();
    const m = o.al().magaza;
    if (!m) throw new Error("not bound");
    const once = JSON.stringify(m.dosyalar);
    const s = aktarimKur(aktarimGirdisi(m, "2026-11-25"));
    expect(JSON.stringify(m.dosyalar)).toBe(once);
    expect(s.koleksiyonlar.muvekkiller?.some((x) => x.id === "M-0007")).toBe(true);
    expect(s.koleksiyonlar.dosyalar?.length).toBeGreaterThan(0);
    expect(s.koleksiyonlar.kisiler?.some((k) => k.id === "AY")).toBe(true);
    expect(s.koleksiyonlar.sayaclar?.some((c) => c.id === "D")).toBe(true);
    expect(s.rapor.sayilar.dosyalar).toBe(s.koleksiyonlar.dosyalar?.length);
  });

  it("a session that is not bound gives an empty input that still converts", () => {
    const g = aktarimGirdisi({ durum: "ulasilamadi", baglanti: null, hatalar: [], baglantiSorunlari: [], dosyalar: {}, sorunlar: [], basarisiz: [] }, "2026-11-25");
    expect(g.tablolar).toEqual([]);
    expect(aktarimKur(g).koleksiyonlar).toEqual({});
  });
});
