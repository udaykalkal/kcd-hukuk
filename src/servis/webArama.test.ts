import { describe, expect, it } from "vitest";
import { isaretciSec } from "../oturum/isaretci";
import { sahteOturum } from "../oturum/sahteOturum";
import type { ModelSecenek } from "../google/claude";
import { asistanIste, type AsistanIstegi } from "./asistanIste";

const BUGUN = "2026-12-03";
const KAYNAKLAR = [{ baslik: "Resmî Gazete ilanı", adres: "https://www.resmigazete.gov.tr/ilan", alan: "resmigazete.gov.tr" }];

async function kur(web?: { arandi: boolean; yok?: boolean; kaynaklar: typeof KAYNAKLAR }) {
  const secenekler: ModelSecenek[] = [];
  const t = sahteOturum({
    kimlik: "ayse@example.test",
    model: { sample: async (_istem: string, secenek: ModelSecenek) => (secenekler.push(secenek), { text: "Yanıt metni", model: "sahte", ...(web ? { web } : {}) }) },
    belgeler: {
      kokler: async () => ({ ok: true, deger: [] }),
      liste: async () => ({ ok: false, kod: "klasor_yok" }),
      ara: async () => ({ ok: true, deger: [] }),
      metin: async (id: string) => ({ ok: true, deger: { id, ad: id, metin: "Belge metni", kisaltildi: false } }),
    },
  });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-12-03T07:00:00Z"));
  await t.oturum.ac();
  return { oturum: t.oturum, secenekler };
}

const SORU: AsistanIstegi = { is: "cevap", soru: "Bugün yürürlükte olan asgari ücret nedir", belgeler: [], web: true };

describe("2.22.1: web search is asked for only by a plain question of a free conversation", () => {
  it("a free question sends the search switch to the model and hands the sources back", async () => {
    const { oturum, secenekler } = await kur({ arandi: true, kaynaklar: KAYNAKLAR });
    const s = await asistanIste(oturum, SORU, BUGUN);
    expect(secenekler[0]?.web).toBe(true);
    expect(s).toMatchObject({ durum: "yanit", metin: "Yanıt metni", web: { arandi: true, kaynaklar: KAYNAKLAR } });
  });

  it("nothing tied to a file or a paper is ever sent with the switch: a file, a ticked document, a source, an open paper, a template, a selection, any other job", async () => {
    const { oturum, secenekler } = await kur({ arandi: true, kaynaklar: KAYNAKLAR });
    const bagli: AsistanIstegi[] = [
      { ...SORU, dosya: "D-0001" },
      { ...SORU, belgeler: [{ id: "b1", ad: "Rapor.pdf" }] },
      { ...SORU, ekKaynaklar: [{ ad: "Karar", metin: "metin" }] },
      { ...SORU, acikBelge: { ad: "Taslak", metin: "metin" } },
      { ...SORU, sablon: { id: "s1", ad: "Sablon.docx" } },
      { ...SORU, secim: "seçili paragraf" },
      { ...SORU, is: "yaz" },
      { ...SORU, is: "ozet" },
      { ...SORU, is: "duzenle" },
      { ...SORU, is: "eposta" },
    ];
    for (const i of bagli) {
      const s = await asistanIste(oturum, i, BUGUN);
      expect(s.durum === "yanit" || s.durum === "okunamadi" || s.durum === "red").toBe(true);
    }
    expect(secenekler.length).toBeGreaterThan(0);
    for (const sc of secenekler) expect(sc.web).toBeUndefined();
  });

  it("a question that did not ask (`web` absent) sends nothing, and a provider with no search is told to the lawyer", async () => {
    const { oturum, secenekler } = await kur({ arandi: false, yok: true, kaynaklar: [] });
    await asistanIste(oturum, { is: "cevap", soru: SORU.soru, belgeler: [] }, BUGUN);
    expect(secenekler[0]?.web).toBeUndefined();
    const s = await asistanIste(oturum, SORU, BUGUN);
    expect(s).toMatchObject({ web: { arandi: false, yok: true, kaynaklar: [] } });
  });
});
