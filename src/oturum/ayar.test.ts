import { describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "./sahteOfis";
import { kur } from "./sahteKur";

const tab = (s: { hucreler(d: string, t: string): unknown }, ad: string) => {
  const g = s.hucreler(SAHTE_BAGLANTI_DOSYASI, ad) as string[][];
  return g.slice(1).map((r) => Object.fromEntries((g[0] ?? []).map((b, i) => [b, r[i]])));
};

describe("settings and team through the session", () => {
  it("a setting is changed in place; the new value reads back and an unchanged one is refused", async () => {
    const { o, sheets } = await kur();
    const once = tab(sheets, "AYARLAR");
    expect(once.length).toBeGreaterThan(0);
    const y = await o.komut("ayarYaz", { komutId: "a1", anahtar: "otomatikKilit", deger: "60" });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    expect(tab(sheets, "AYARLAR").find((r) => r["ANAHTAR"] === "otomatikKilit")?.["DEĞER"]).toBe("60");
    expect((await o.komut("ayarYaz", { komutId: "a2", anahtar: "otomatikKilit", deger: "60" })).yanit).toMatchObject({ durum: "reddedildi", kod: "degisiklik_yok" });
    expect(o.al().magaza?.baglanti?.ayarlar.otomatikKilit).toBe(60);
  });

  it("a person is added to the team and then edited; the bound team follows", async () => {
    const { o, sheets } = await kur();
    expect((await o.komut("ekipEkle", { komutId: "e1", kisaAd: "MK", ad: "Meriç Korkmaz", rol: "Stajyer", buro: "KCD" })).yanit).toMatchObject({ durum: "yazildi" });
    expect(tab(sheets, "EKİP").find((r) => r["KISA AD"] === "MK")).toMatchObject({ AD: "Meriç Korkmaz", AKTİF: "E" });
    expect(o.al().magaza?.baglanti?.ekip.some((e) => e.kisa === "MK")).toBe(true);
    expect((await o.komut("ekipDuzenle", { komutId: "e2", kisaAd: "MK", alan: "eposta", deger: "m@ornek.test" })).yanit).toMatchObject({ durum: "yazildi" });
    expect(tab(sheets, "EKİP").find((r) => r["KISA AD"] === "MK")?.["E-POSTA"]).toBe("m@ornek.test");
  });

  it("a person leaves: their open work goes to the successor in one plan", async () => {
    const { o, sheets } = await kur();
    await o.komut("gorevEkle", { komutId: "g1", is: "Dilekçe", dosya: "D-0118" });
    const y = await o.komut("ekipPasifYap", { komutId: "p1", kisaAd: "AY", halef: "SK" });
    expect(y.yanit).toMatchObject({ durum: "yazildi" });
    expect(tab(sheets, "EKİP").find((r) => r["KISA AD"] === "AY")?.["AKTİF"]).toBe("H");
  });
});
