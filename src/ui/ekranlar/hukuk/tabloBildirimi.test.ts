import { describe, expect, it } from "vitest";
import { SAHTE_BAGLANTI_DOSYASI } from "../../../oturum/sahteOfis";
import { sahteOturum } from "../../../oturum/sahteOturum";

/**
 * 2.20.1: the notice a lawyer reads after saving a figure names the table and the figure, and never says "satır".
 * (The audit entry of the command is plain too.)
 */
async function hazir() {
  const t = sahteOturum();
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t.oturum;
}
const metin = (y: unknown): string => JSON.stringify(y);

describe("2.20.1: the notice after a saved figure", () => {
  it("one figure: the table, the day and the figure", async () => {
    const o = await hazir();
    const y = await o.komut("resmiTabloSatirEkle", { komutId: "b1", tablo: "ticari-avans", a: "01.01.2027", b: "48,25" });
    expect(y.etkinlik).toBe("Ticari avans faizi kaydedildi · 01.01.2027 tarihinden itibaren %48,25");
    expect(metin(y)).not.toMatch(/satır/i);
  });
  it("a corrected figure says so in the same words", async () => {
    const o = await hazir();
    await o.komut("resmiTabloSatirEkle", { komutId: "b2", tablo: "ticari-avans", a: "01.01.2027", b: "48,25" });
    const y = await o.komut("resmiTabloSatirDuzelt", { komutId: "b3", tablo: "ticari-avans", eskiA: "2027-01-01", a: "01.01.2027", b: "49" });
    expect(y.etkinlik).toBe("Ticari avans faizi düzeltildi · 01.01.2027 tarihinden itibaren %49,00");
    expect(metin(y)).not.toMatch(/satır/i);
  });
  it("many figures at once: N değer kaydedildi", async () => {
    const o = await hazir();
    const y = await o.komut("resmiTabloTopluYaz", { komutId: "b4", tablo: "ticari-avans", satirlar: [{ a: "01.01.2027", b: "48" }, { a: "01.07.2027", b: "47" }] });
    expect(y.etkinlik).toBe("2 değer kaydedildi · Ticari avans faizi");
    expect(metin(y)).not.toMatch(/satır/i);
  });
});
