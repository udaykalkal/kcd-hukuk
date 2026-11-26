import { describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "./sahteOfis";
import { sahteOturum } from "./sahteOturum";
import { sablonEslemeYaz, SABLON_ROLU } from "./sablonEsleme";

async function kur() {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  const klasorler = () => t.sheets.hucreler(SAHTE_BAGLANTI_DOSYASI, "KLASÖRLER");
  return { t, klasorler };
}

describe("sablonEslemeYaz", () => {
  it("appends one row with the role, the main büro, the id, the name and VAR when there is none", async () => {
    const { t, klasorler } = await kur();
    const once = klasorler().length;
    const s = await sablonEslemeYaz(await sheetsOf(t), SAHTE_BAGLANTI_DOSYASI, "KCD", { id: "klasorSablonlar000001", ad: "Şablonlar" });
    expect(s.ok).toBe(true);
    const son = klasorler().slice(-1)[0];
    expect(klasorler()).toHaveLength(once + 1);
    expect(son?.slice(0, 5)).toEqual([SABLON_ROLU, "KCD", "klasorSablonlar000001", "Şablonlar", "VAR"]);
  });

  it("a second choice replaces the same row, never a second one", async () => {
    const { t, klasorler } = await kur();
    const sheets = await sheetsOf(t);
    await sablonEslemeYaz(sheets, SAHTE_BAGLANTI_DOSYASI, "KCD", { id: "klasorSablonlar000001", ad: "Şablonlar" });
    const n = klasorler().length;
    await sablonEslemeYaz(sheets, SAHTE_BAGLANTI_DOSYASI, "KCD", { id: "klasorBaska00000002", ad: "Yeni şablonlar" });
    expect(klasorler()).toHaveLength(n);
    expect(klasorler().filter((r) => r[0] === SABLON_ROLU).map((r) => r[2])).toEqual(["klasorBaska00000002"]);
  });

  it("forgetting blanks the id and the name in the same row; the row stays and a later choice reuses it", async () => {
    const { t, klasorler } = await kur();
    const sheets = await sheetsOf(t);
    await sablonEslemeYaz(sheets, SAHTE_BAGLANTI_DOSYASI, "KCD", { id: "klasorSablonlar000001", ad: "Şablonlar" });
    const n = klasorler().length;
    expect((await sablonEslemeYaz(sheets, SAHTE_BAGLANTI_DOSYASI, "KCD", null)).ok).toBe(true);
    const satir = klasorler().find((r) => r[0] === SABLON_ROLU);
    expect([satir?.[2], satir?.[3]]).toEqual(["", ""]);
    expect(klasorler()).toHaveLength(n);
    await sablonEslemeYaz(sheets, SAHTE_BAGLANTI_DOSYASI, "KCD", { id: "klasorUcuncu0000003", ad: "Üç" });
    expect(klasorler()).toHaveLength(n);
    expect(klasorler().find((r) => r[0] === SABLON_ROLU)?.[2]).toBe("klasorUcuncu0000003");
  });

  it("another büro's row is left alone", async () => {
    const { t, klasorler } = await kur();
    const sheets = await sheetsOf(t);
    await sablonEslemeYaz(sheets, SAHTE_BAGLANTI_DOSYASI, "AYH", { id: "klasorAyhSablon00001", ad: "AYH" });
    await sablonEslemeYaz(sheets, SAHTE_BAGLANTI_DOSYASI, "KCD", { id: "klasorSablonlar000001", ad: "Şablonlar" });
    expect(klasorler().filter((r) => r[0] === SABLON_ROLU).map((r) => r[1])).toEqual(["AYH", "KCD"]);
  });

  it("the session method writes the row and the program sees the mapping at once; forgetting hides it again", async () => {
    const { t } = await kur();
    expect((await t.oturum.sablonKlasoruYaz({ id: "klasorSablonlar000001", ad: "Şablonlar" })).ok).toBe(true);
    const bul = () => t.oturum.al().magaza?.baglanti?.klasorler.find((k) => k.rol === SABLON_ROLU);
    expect(bul()).toMatchObject({ id: "klasorSablonlar000001", buro: "KCD", yazma: true });
    expect((await t.oturum.sablonKlasoruYaz(null)).ok).toBe(true);
    expect(bul()).toBeUndefined();
  });
});

async function sheetsOf(t: ReturnType<typeof sahteOturum>) {
  return t.sheets;
}
