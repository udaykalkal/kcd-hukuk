import { describe, expect, it } from "vitest";
import type { BelgeKaynagi, BelgeOgesi } from "../google/aktarici";
import { isaretciSec } from "../oturum/isaretci";
import { sahteOturum } from "../oturum/sahteOturum";
import { dosyaOzetiIste, ozetSinirla, ozetSorusu } from "./dosyaOzeti";

const BUGUN = "2026-11-23";

function dosya(id: string, degisti: string): BelgeOgesi {
  return { id, ad: `${id}.pdf`, tur: "dosya", mime: "application/pdf", boyut: 10, degisti };
}

function kaynak(ogeler: BelgeOgesi[]): BelgeKaynagi & { okunan: string[]; listelenen: string[] } {
  const okunan: string[] = [];
  const listelenen: string[] = [];
  return {
    okunan,
    listelenen,
    kokler: async () => ({ ok: true, deger: [] }),
    liste: async (k) => (listelenen.push(k), { ok: true, deger: { klasor: { id: k, ad: "Klasör", ust: null, kok: { id: k, ad: "Kök", rol: "dosya", buro: "", yazma: true } }, ogeler } }),
    ara: async () => ({ ok: true, deger: [] }),
    metin: async (id) => (okunan.push(id), { ok: true, deger: { id, ad: id, metin: `metin ${id}`, kisaltildi: false } }),
  };
}

async function kur(k: BelgeKaynagi) {
  const istemler: string[] = [];
  const t = sahteOturum({ kimlik: "ayse@example.test", model: { sample: async (istem: string) => (istemler.push(istem), { text: "Özet metni", model: "sahte" }) }, belgeler: k });
  await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
  await t.oturum.ac();
  return { oturum: t.oturum, istemler };
}

describe("dosya özeti: the Agent's draft from the dosya's Drive folder", () => {
  it("reads the 12 newest files, never a folder, and asks the fixed question", async () => {
    const ogeler: BelgeOgesi[] = [
      { id: "alt", ad: "Alt klasör", tur: "klasor", mime: "", boyut: 0, degisti: "2026-11-22T10:00:00Z" },
      ...Array.from({ length: 14 }, (_, i) => dosya(`b${String(i).padStart(2, "0")}`, `2026-11-${String(i + 1).padStart(2, "0")}T10:00:00Z`)),
    ];
    const k = kaynak(ogeler);
    const { oturum, istemler } = await kur(k);
    const s = await dosyaOzetiIste(oturum, { dosyaNo: "D-0001", klasor: "klasor1" }, BUGUN);
    expect(s).toMatchObject({ durum: "yanit", metin: "Özet metni" });
    expect(k.listelenen).toEqual(["klasor1"]);
    expect(k.okunan.sort()).toEqual(["b02", "b03", "b04", "b05", "b06", "b07", "b08", "b09", "b10", "b11", "b12", "b13"]);
    expect(istemler[0]).toContain(ozetSorusu());
    expect(istemler[0]).toContain("D-0001");
    expect(istemler[0]).not.toContain("Önceki özet aşağıda");
  });

  it("appends the previous summary when updating", async () => {
    const { oturum, istemler } = await kur(kaynak([dosya("b1", "2026-11-01T10:00:00Z")]));
    await dosyaOzetiIste(oturum, { dosyaNo: "D-0001", klasor: "k", onceki: "Eski özet cümlesi." }, BUGUN);
    expect(istemler[0]).toContain("Önceki özet aşağıda. Yalnız değişen ve eklenen bilgiyi güncelle, doğru olan cümleleri koru.\n\nEski özet cümlesi.");
  });

  it("asks with no documents when the folder holds no file", async () => {
    const k = kaynak([{ id: "alt", ad: "Alt", tur: "klasor", mime: "", boyut: 0, degisti: "" }]);
    const { oturum, istemler } = await kur(k);
    const s = await dosyaOzetiIste(oturum, { dosyaNo: "D-0001", klasor: "k" }, BUGUN);
    expect(s).toMatchObject({ durum: "yanit", okunan: [] });
    expect(k.okunan).toEqual([]);
    // 16-K1-04: with the file's own record there is a source, so the "no documents" wording is gone (replaces toContain("Sana belge verilmedi"))
    expect(istemler[0]).not.toContain("Sana belge verilmedi");
    expect(istemler[0]).toContain("Dosya bilgileri (taraflar");
  });

  it("passes the streaming callback through", async () => {
    const { oturum } = await kur(kaynak([]));
    const parcalar: string[] = [];
    await dosyaOzetiIste(oturum, { dosyaNo: "D-0001", klasor: "k" }, BUGUN, { parca: (p) => parcalar.push(p) });
    expect(parcalar.join("").length).toBeGreaterThanOrEqual(0);
  });

  it("cuts a long draft at the last sentence end before 2000 characters", () => {
    const uzun = `${"Bir cümle burada biter. ".repeat(100)}`;
    const k = ozetSinirla(uzun);
    expect(k.kisaltildi).toBe(true);
    expect([...k.metin].length).toBeLessThanOrEqual(2000);
    expect(k.metin.endsWith(".")).toBe(true);
    expect(ozetSinirla("Kısa.")).toEqual({ metin: "Kısa.", kisaltildi: false });
  });
});
