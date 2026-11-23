import { describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "./sahteOfis";
import { kur } from "./sahteKur";

const ayarlar = (s: { hucreler(d: string, t: string): unknown }) => (s.hucreler(SAHTE_BAGLANTI_DOSYASI, "AYARLAR") as string[][]).slice(1);

describe("Resmî tablolar through the session", () => {
  it("a row is written into the connection file's AYARLAR, read back, and changed by the next command", async () => {
    const { o, sheets } = await kur();
    const once = ayarlar(sheets).length;
    const e = await o.komut("resmiTabloSatirEkle", { komutId: "r1", tablo: "yasal-faiz", a: "01.01.2026", b: "24" });
    expect(e.yanit).toMatchObject({ durum: "yazildi" });
    const satirlar = ayarlar(sheets);
    expect(satirlar).toHaveLength(once + 1);
    const yeni = satirlar.find((r) => r[0] === "resmiTablo.yasal-faiz");
    expect(JSON.parse(String(yeni?.[1]))).toMatchObject({ v: 1, satirlar: [{ a: "2026-01-01", b: 24000 }] });
    // the store was bound again: the next command sees the row and changes it in place (no second row)
    const d = await o.komut("resmiTabloSatirDuzelt", { komutId: "r2", tablo: "yasal-faiz", eskiA: "2026-01-01", a: "01.01.2026", b: "25" });
    expect(d.yanit).toMatchObject({ durum: "yazildi" });
    expect(ayarlar(sheets).filter((r) => r[0] === "resmiTablo.yasal-faiz")).toHaveLength(1);
    expect(JSON.parse(String(ayarlar(sheets).find((r) => r[0] === "resmiTablo.yasal-faiz")?.[1])).satirlar).toEqual([{ a: "2026-01-01", b: 25000 }]);
  });
  it("the settings already in the file are untouched", async () => {
    const { o, sheets } = await kur();
    const once = JSON.stringify(ayarlar(sheets));
    await o.komut("resmiTabloSatirEkle", { komutId: "r1", tablo: "aaut", a: "Nispi oran", b: "6" });
    for (const r of JSON.parse(once) as string[][]) expect(ayarlar(sheets)).toContainEqual(r);
  });
  it("a refusal writes nothing", async () => {
    const { o, sheets } = await kur();
    const once = ayarlar(sheets).length;
    expect((await o.komut("resmiTabloSatirEkle", { komutId: "r1", tablo: "yasal-faiz", a: "01.01.2026", b: "abc" })).yanit).toMatchObject({ durum: "reddedildi", kod: "oran_gecersiz" });
    expect(ayarlar(sheets)).toHaveLength(once);
  });
});
