import { describe, expect, it } from "vitest";
import { baglam } from "../alan/dosya/sahteDepo";
import { KONTROL_KURALLARI } from "../alan/hukuk/kontrolKurallari";
import { onayliKontrolKurallari } from "../alan/hukuk/sorguOnay";
import type { BelgeKaynagi } from "../google/aktarici";
import { isaretciSec } from "../oturum/isaretci";
import { sahteOturum } from "../oturum/sahteOturum";
import { asistanIste } from "./asistanIste";

/** ER-K-14 (authorised 02.12.2026): the check after drafting takes the legal rows from the request; absent = today's rows. */
const BUGUN = "2026-11-23";
const MODEL_METNI = "Sayın Mahkeme,\n6100 sayılı TBK m. 117 uyarınca temerrüt doğdu.";
const bosKaynak: BelgeKaynagi = {
  kokler: async () => ({ ok: true, deger: [] }),
  liste: async () => ({ ok: false, kod: "klasor_yok" }),
  ara: async () => ({ ok: true, deger: [] }),
  metin: async () => ({ ok: false, kod: "belge_metinsiz" }),
};

async function kur() {
  const istemler: string[] = [];
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (istem: string) => (istemler.push(istem), { text: MODEL_METNI, model: "sahte" }) }, belgeler: bosKaynak });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
  await t.oturum.ac();
  return { oturum: t.oturum, istemler };
}
/** The fence of the data blocks is random per request; everything else must be equal. */
const sabit = (l: string[]): string[] => l.map((x) => x.replace(/VERI-[A-Za-z0-9_-]+/g, "VERI-x"));
const bulgu = (s: Awaited<ReturnType<typeof asistanIste>>) => (s.durum === "yanit" ? (s.kontrol?.bulgular ?? []).filter((b) => b.aciklama.includes("6100")) : []);
const YES = { kim: "AY", zaman: "2026-12-03T10:00:00.000Z" };
const GIRDI = { is: "yaz" as const, soru: "İhtar yaz.", belgeler: [] };

describe("ER-K-14: the check after drafting can take confirmed legal rows", () => {
  it("without the field the request and the check are today's: the finding is a warning that waits for a lawyer", async () => {
    const a = await kur();
    const s = await asistanIste(a.oturum, GIRDI, BUGUN);
    expect(bulgu(s).length).toBeGreaterThan(0);
    expect(bulgu(s).every((b) => b.seviye === "uyari" && b.aciklama.includes("avukat onayı bekliyor"))).toBe(true);
    // the same request with the plain rows given explicitly is the same answer
    const b = await kur();
    const s2 = await asistanIste(b.oturum, { ...GIRDI, kurallar: KONTROL_KURALLARI }, BUGUN);
    expect(s2).toEqual(s);
    expect(sabit(b.istemler)).toEqual(sabit(a.istemler));
  });

  it("with confirmed rows the finding that rested on an unconfirmed row becomes an error, and nothing else changes (the model sees the same words)", async () => {
    const a = await kur();
    const s = await asistanIste(a.oturum, GIRDI, BUGUN);
    const b = await kur();
    const kurallar = onayliKontrolKurallari(baglam({ ayar: [{ anahtar: "hukukiSatirOnayi", deger: JSON.stringify({ A1: YES }) }] }).depo);
    const s2 = await asistanIste(b.oturum, { ...GIRDI, kurallar }, BUGUN);
    expect(bulgu(s2).every((x) => x.seviye === "hata" && !x.aciklama.includes("avukat onayı bekliyor"))).toBe(true);
    expect(sabit(b.istemler)).toEqual(sabit(a.istemler));
    if (s.durum === "yanit" && s2.durum === "yanit") {
      expect({ ...s2, kontrol: undefined }).toEqual({ ...s, kontrol: undefined });
      expect(s2.kontrol?.temizMetin).toBe(s.kontrol?.temizMetin);
    }
  });
});
