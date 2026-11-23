import { describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "./sahteOfis";
import { sahteOturum, type SahteOturum } from "./sahteOturum";

async function bagli(secim = true): Promise<SahteOturum> {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  if (secim) await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}

describe("the format run through the session", () => {
  it("plans without writing a single cell", async () => {
    const t = await bagli();
    const once = JSON.stringify(t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR"));
    await t.oturum.duzenPlani();
    const plan = t.oturum.al().duzen.plan;
    expect(plan?.length).toBe(5);
    expect(plan?.flatMap((p) => p.birimler).some((b) => b.durum === "uygulanacak")).toBe(true);
    expect(JSON.stringify(t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR"))).toBe(once);
    expect(t.sheets.yapiOku(SAHTE_DOSYA.dosya ?? "").meta["kcd-duzen"]).toBeUndefined();
  });

  it("needs a connection to plan", async () => {
    const t = sahteOturum();
    await t.oturum.duzenPlani();
    expect(t.oturum.al().red).toEqual({ kod: "bagli_degil" });
  });

  it("applies only after the chosen person types their own short name", async () => {
    const t = await bagli();
    await t.oturum.duzenPlani();
    await t.oturum.duzenUygula("SK");
    expect(t.oturum.al().red).toEqual({ kod: "onay_gerekli" });
    expect(t.sheets.yapiOku(SAHTE_DOSYA.dosya ?? "").meta["kcd-duzen"]).toBeUndefined();
    await t.oturum.duzenUygula(" ay ");
    expect(t.oturum.al().red).toBeNull();
    const sonuc = t.oturum.al().duzen.sonuc ?? [];
    expect(sonuc.length).toBe(5);
    expect(sonuc.flatMap((s) => s.sonuclar).filter((x) => x.sonuc === "hata")).toEqual([]);
    expect(t.sheets.yapiOku(SAHTE_DOSYA.dosya ?? "").meta["kcd-duzen"]).toContain("dosya.etiketler@davalar");
    expect((t.sheets.hucreler(SAHTE_DOSYA.dosya ?? "", "DAVALAR")[0] ?? []).slice(0, 4)).toEqual(["KCD NO", "MÜVEKKİL", "MÜVEKKİL NO", "DURUM"]);
  });

  it("refuses to apply without a chosen person or without a plan", async () => {
    const t = await bagli(false);
    await t.oturum.duzenPlani();
    await t.oturum.duzenUygula("AY");
    expect(t.oturum.al().red).toEqual({ kod: "kayit_yok" });
    const u = await bagli();
    await u.oturum.duzenUygula("AY");
    expect(u.oturum.al().red).toEqual({ kod: "bagli_degil" });
  });

  it("a second plan after a run finds nothing left to do", async () => {
    const t = await bagli();
    await t.oturum.duzenPlani();
    await t.oturum.duzenUygula("AY");
    await t.oturum.duzenPlani();
    const kalan = t.oturum.al().duzen.plan?.flatMap((p) => p.birimler).filter((b) => b.durum === "uygulanacak") ?? [];
    expect(kalan).toEqual([]);
  });
});
