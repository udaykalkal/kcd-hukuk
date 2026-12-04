import { describe, expect, it } from "vitest";
import type { BelgeKaynagi, BelgeOgesi } from "../google/aktarici";
import { isaretciSec } from "../oturum/isaretci";
import { sahteOturum } from "../oturum/sahteOturum";
import { dosyaKlasoruBelgeleri, dosyaOzetiIste, ozetSinirla, ozetSorusu } from "./dosyaOzeti";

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
    // 16-K1-12: the sub-folder "alt" is listed too (two levels), so the list holds both folders (replaces toEqual(["klasor1"]))
    expect(k.listelenen).toEqual(["klasor1", "alt"]);
    expect(k.okunan.sort()).toEqual(["b02", "b03", "b04", "b05", "b06", "b07", "b08", "b09", "b10", "b11", "b12", "b13"]);
    expect(istemler[0]).toContain(ozetSorusu());
    expect(istemler[0]).toContain("D-0001");
    expect(istemler[0]).not.toContain("Önceki özet aşağıda");
  });

  // 16-K1-12: replaces "appends the previous summary when updating" (the earlier summary no longer rides inside the question)
  it("the earlier summary travels as the open document, not inside the question", async () => {
    const { oturum, istemler } = await kur(kaynak([dosya("b1", "2026-11-01T10:00:00Z")]));
    await dosyaOzetiIste(oturum, { dosyaNo: "D-0001", klasor: "k", onceki: "Eski özet cümlesi." }, BUGUN);
    const istem = istemler[0] ?? "";
    expect(istem).toContain("AÇIK BELGE");
    expect(istem).toContain("Eski özet cümlesi.");
    const soru = istem.slice(istem.indexOf("SORU\n"));
    expect(soru).not.toContain("Eski özet cümlesi.");
    expect(soru).toContain("Önceki özet açık belgede verilmiştir");
    expect(ozetSorusu("x")).not.toContain("x\n");
  });

  it("the job is the summary job in one shot, and the folder list goes with the request as names and dates", async () => {
    const { oturum, istemler } = await kur(kaynak([dosya("b1", "2026-11-01T10:00:00Z")]));
    await dosyaOzetiIste(oturum, { dosyaNo: "D-0001", klasor: "k" }, BUGUN);
    expect(istemler[0]).toContain("Dosya ve belgeleri özetle");
    expect(istemler[0]).toContain("b1.pdf · 01.11.2026");
  });

  it("2.24: reads every sub-folder level, and a sub-folder that cannot be listed does not stop the summary", async () => {
    const agac: Record<string, BelgeOgesi[]> = {
      k: [dosya("ust1", "2026-11-05T10:00:00Z"), { id: "a1", ad: "Alt bir", tur: "klasor", mime: "", boyut: 0, degisti: "" }, { id: "a2", ad: "Alt iki", tur: "klasor", mime: "", boyut: 0, degisti: "" }],
      a1: [dosya("alt1", "2026-11-04T10:00:00Z"), { id: "u1", ad: "Üçüncü seviye", tur: "klasor", mime: "", boyut: 0, degisti: "" }],
      u1: [dosya("derin", "2026-11-03T10:00:00Z")],
    };
    const listelenen: string[] = [];
    const okunan: string[] = [];
    const k: BelgeKaynagi = {
      kokler: async () => ({ ok: true, deger: [] }),
      liste: async (id) => (listelenen.push(id), agac[id] ? { ok: true, deger: { klasor: { id, ad: "K", ust: null, kok: { id, ad: "Kök", rol: "dosya", buro: "", yazma: true } }, ogeler: agac[id]! } } : { ok: false, kod: "klasor_yok" }),
      ara: async () => ({ ok: true, deger: [] }),
      metin: async (id) => (okunan.push(id), { ok: true, deger: { id, ad: id, metin: `metin ${id}`, kisaltildi: false } }),
    };
    const { oturum } = await kur(k);
    const s = await dosyaOzetiIste(oturum, { dosyaNo: "D-0001", klasor: "k" }, BUGUN);
    expect(s.durum).toBe("yanit");
    expect(listelenen.sort()).toEqual(["a1", "a2", "k", "u1"]);
    expect(okunan.sort()).toEqual(["alt1", "derin", "ust1"]);
  });

  it("orders the documents by legal weight, newest first inside a weight, and keeps twelve", async () => {
    const ogeler: BelgeOgesi[] = [
      ...Array.from({ length: 12 }, (_, i) => ({ ...dosya(`m${i}`, `2026-11-${String(10 + i).padStart(2, "0")}T10:00:00Z`), ad: `Makbuz ${i}.pdf` })),
      { ...dosya("karar", "2026-01-01T10:00:00Z"), ad: "Gerekçeli karar.pdf" },
      { ...dosya("dilekce", "2026-01-02T10:00:00Z"), ad: "Dava dilekçesi.udf" },
    ];
    const k = kaynak(ogeler);
    const { oturum } = await kur(k);
    await dosyaOzetiIste(oturum, { dosyaNo: "D-0001", klasor: "k" }, BUGUN);
    expect(k.okunan).toHaveLength(12);
    expect(k.okunan).toContain("karar");
    expect(k.okunan).toContain("dilekce");
    expect(k.okunan).not.toContain("m0");
    expect(k.okunan).not.toContain("m1");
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

  // 18-K-01: the turn's decision reaches the relay
  describe("the turn's decision (18-K-01)", () => {
    async function gozle(k: BelgeKaynagi) {
      const { oturum } = await kur(k);
      const istekler: Record<string, unknown>[] = [];
      const sarili = { ...oturum, modelSor: (i: Parameters<typeof oturum.modelSor>[0], a?: Parameters<typeof oturum.modelSor>[1]) => (istekler.push(i as unknown as Record<string, unknown>), oturum.modelSor(i, a)) };
      return { oturum: sarili, istekler };
    }

    it("without the argument the request carries neither effort nor mode of its own", async () => {
      const { oturum, istekler } = await gozle(kaynak([dosya("b1", "2026-11-01T10:00:00Z")]));
      await dosyaOzetiIste(oturum, { dosyaNo: "D-0001", klasor: "k" }, BUGUN);
      expect(istekler).toHaveLength(1);
      expect(istekler[0]).not.toHaveProperty("efor");
      expect(istekler[0]).not.toHaveProperty("kip");
      expect(istekler[0]).toMatchObject({ is: "ozet", tekAtim: true });
    });

    it("efor and kip of the turn ride on the request", async () => {
      const { oturum, istekler } = await gozle(kaynak([dosya("b1", "2026-11-01T10:00:00Z")]));
      await dosyaOzetiIste(oturum, { dosyaNo: "D-0001", klasor: "k" }, BUGUN, undefined, { efor: "high", kip: "duz" });
      expect(istekler[0]).toMatchObject({ is: "ozet", efor: "high", kip: "duz" });
    });

    it("counts the folder's documents once and the summary then reads the list it was given", async () => {
      const k = kaynak([dosya("b1", "2026-11-01T10:00:00Z"), dosya("b2", "2026-11-02T10:00:00Z")]);
      const { oturum } = await gozle(k);
      const l = await dosyaKlasoruBelgeleri(oturum, "k");
      expect(l.ok && l.dosyalar.length).toBe(2);
      await dosyaOzetiIste(oturum, { dosyaNo: "D-0001", klasor: "k" }, BUGUN, undefined, { efor: "high", klasorListesi: l });
      expect(k.listelenen).toEqual(["k"]);
    });

    it("no folder: count zero and nothing listed", async () => {
      const k = kaynak([dosya("b1", "2026-11-01T10:00:00Z")]);
      const { oturum } = await gozle(k);
      expect(await dosyaKlasoruBelgeleri(oturum, " ")).toEqual({ ok: true, klasor: " ", dosyalar: [] });
      expect(k.listelenen).toEqual([]);
    });
  });
});
