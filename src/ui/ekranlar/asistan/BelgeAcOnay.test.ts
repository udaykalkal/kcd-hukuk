import { afterEach, describe, expect, it } from "vitest";
import { onayliKontrolKurallari } from "../../../alan/hukuk/sorguOnay";
import { dogrulanacakOku, dogrulanacakTemizle } from "../belge/dogrulanacak";
import { taslakMetinden, taslakSil } from "../belge/taslakDurum";
import { belgeAcHazirla } from "./belgeAcHazirla";
import { EVET as YES, onayDeposu } from "./onayTest";

const METIN = "6100 sayılı TBK m. 117 uyarınca temerrüt doğdu.";
const bulgular = async (kurallar?: ReturnType<typeof onayliKontrolKurallari>) => {
  const t = taslakMetinden("Dilekçe", METIN, "2026-12-03T10:00:00Z", "oturum", "D-0118");
  try {
    const h = belgeAcHazirla(METIN, { baslik: METIN, kurallar: () => kurallar });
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
    const onayli = onayliKontrolKurallari(onayDeposu({ A1: YES }));
    const sonra = await bulgular(onayli);
    expect(sonra.length).toBe(bugun.length);
    expect(sonra.every((s) => s === "hata")).toBe(true);
    expect(await bulgular(onayliKontrolKurallari(onayDeposu()))).toEqual(bugun);
  });
});
