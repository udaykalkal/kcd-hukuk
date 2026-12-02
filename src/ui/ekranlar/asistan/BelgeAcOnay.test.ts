import { afterEach, describe, expect, it } from "vitest";
import { baglam } from "../../../alan/dosya/sahteDepo";
import { onayliKontrolKurallari } from "../../../alan/hukuk/sorguOnay";
import { dogrulanacakOku, dogrulanacakTemizle } from "../belge/dogrulanacak";
import { taslakMetinden, taslakSil } from "../belge/taslakDurum";
import { belgeAcHazirla } from "./belgeAcHazirla";

const YES = { kim: "AY", zaman: "2026-12-03T10:00:00.000Z" };
const METIN = "6100 sayılı TBK m. 117 uyarınca temerrüt doğdu.";
const bulgular = async (kurallar?: ReturnType<typeof onayliKontrolKurallari>) => {
  const t = taslakMetinden("Dilekçe", METIN, "2026-12-03T10:00:00Z", "oturum", "D-0118");
  try {
    const h = belgeAcHazirla(METIN, { baslik: METIN }, kurallar);
    await h.sonra(t.id, { belgeMetni: async () => ({ ok: false, kod: "giris_yok" }) }, { simdi: "2026-12-03" });
    return (dogrulanacakOku(t.id)?.bulgular ?? []).filter((b) => b.metin.includes("6100")).map((b) => b.seviye);
  } finally {
    taslakSil(t.id);
  }
};

afterEach(() => dogrulanacakTemizle());

describe("20-UA-03 'Belge olarak aç' checks the paper with the confirmed rows", () => {
  it("with no store the findings are today's; with a confirmed row the finding is an error", async () => {
    const bugun = await bulgular();
    expect(bugun.length).toBeGreaterThan(0);
    expect(bugun.every((s) => s === "uyari")).toBe(true);
    const onayli = onayliKontrolKurallari(baglam({ ayar: [{ anahtar: "hukukiSatirOnayi", deger: JSON.stringify({ A1: YES }) }] }).depo);
    const sonra = await bulgular(onayli);
    expect(sonra.length).toBe(bugun.length);
    expect(sonra.every((s) => s === "hata")).toBe(true);
    expect(await bulgular(onayliKontrolKurallari(baglam({}).depo))).toEqual(bugun);
  });
});
