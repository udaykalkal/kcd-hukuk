import { describe, expect, it } from "vitest";
import { sahteClaude } from "../google/claude";
import { depoSahte } from "../google/depo.sahte";
import { sheetsSahte } from "../google/sheets.sahte";
import { isaretciSec } from "./isaretci";
import { oturumKur, type AnahtarKasasi } from "./oturum";
import { sahteOfisKur } from "./sahteOfis";

async function kur(secenek: { model?: boolean; kimlik?: string | null; kasa?: AnahtarKasasi } = {}) {
  const sheets = sheetsSahte();
  sahteOfisKur(sheets, []);
  const depo = depoSahte();
  await isaretciSec(depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
  const model = sahteClaude("Yanıt metni");
  let n = 0;
  const oturum = oturumKur({
    depo,
    sheets: async () => sheets,
    simdi: () => new Date("2026-11-23T07:00:00Z"),
    uuid: () => `u${++n}`,
    cihaz: "test",
    ...(secenek.kimlik === null ? {} : { kimlik: async () => secenek.kimlik ?? "ayse@example.test", otomatikBaglan: true }),
    ...(secenek.model === false ? {} : { model: () => model }),
    ...(secenek.kasa ? { anahtarKasasi: secenek.kasa } : {}),
  });
  await oturum.ac();
  return { oturum, model };
}

describe("Asistan through the session (Y-50)", () => {
  it("a question passes the privacy gate and reaches the model; the answer comes back", async () => {
    const { oturum, model } = await kur();
    expect(oturum.al().modelli).toBe(true);
    const s = await oturum.asistanSor("Kıdem tazminatında zamanaşımı kaç yıldır?");
    expect(s).toEqual({ ok: true, deger: { metin: "Yanıt metni", model: "sahte" } });
    expect(model.istemler).toHaveLength(1);
    expect(model.istemler[0]).toContain("Kıdem tazminatında zamanaşımı kaç yıldır?");
  });

  it("a bare 11-digit number in the question does not go out", async () => {
    const { oturum, model } = await kur();
    await oturum.asistanSor("12345678901 numaralı kişi için ne yapılır?");
    expect(model.istemler[0]).not.toContain("12345678901");
  });

  it("an empty question, no model, or nobody chosen sends nothing", async () => {
    const a = await kur();
    expect(await a.oturum.asistanSor("   ")).toMatchObject({ ok: false });
    expect(a.model.istemler).toHaveLength(0);
    const b = await kur({ model: false });
    expect(b.oturum.al().modelli).toBe(false);
    expect(await b.oturum.asistanSor("Soru")).toEqual({ ok: false, kod: "anahtar_yok" });
    const c = await kur({ kimlik: "yabanci@example.test" });
    expect(await c.oturum.asistanSor("Soru")).toEqual({ ok: false, kod: "giris_yok" });
    expect(c.model.istemler).toHaveLength(0);
  });

  it("the chosen model and effort go with the question and survive a reload on this device", async () => {
    const secenekler: unknown[] = [];
    const sheets = sheetsSahte();
    sahteOfisKur(sheets, []);
    const depo = depoSahte();
    await isaretciSec(depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
    const kaynak = { depo, sheets: async () => sheets, simdi: () => new Date("2026-11-23T07:00:00Z"), uuid: () => "u1", cihaz: "test", kimlik: async () => "ayse@example.test", otomatikBaglan: true, model: () => ({ sample: async (_i: string, se: unknown) => (secenekler.push(se), { text: "ok" }) }) };
    const ilk = oturumKur(kaynak);
    await ilk.ac();
    await ilk.modelSecimiYaz({ model: "meta/llama-x", efor: "medium" });
    await ilk.asistanSor("Soru");
    expect(secenekler.at(-1)).toEqual({ modelTier: "default", model: "meta/llama-x", effort: "medium" });
    const sonra = oturumKur(kaynak);
    await sonra.ac();
    expect(sonra.al().modelSecimi).toEqual({ model: "meta/llama-x", efor: "medium" });
  });

  it("the question carries the built-in directions for the job", async () => {
    const { oturum, model } = await kur();
    await oturum.asistanSor("Kira tespit davası nedir?");
    expect(model.istemler[0]).toContain("Uydurma.");
    expect(model.istemler[0]).toContain("Sana belge verilmedi");
    expect(model.istemler[0]).toContain("Soruyu yanıtla");
  });

  it("the key vault is reached only through the session", async () => {
    const cagri: string[] = [];
    const kasa: AnahtarKasasi = {
      durum: async () => (cagri.push("durum"), { ok: true, deger: { kendi: { saglayici: "nvidia", model: "", son4: "ABCD", tarih: "2026-11-24" }, ofis: null, yonetici: false, saglayicilar: [] } }),
      koy: async (a, k, se) => (cagri.push(`koy:${k}:${a.length}:${se?.saglayici ?? "-"}`), { ok: true, deger: { saglayici: se?.saglayici ?? "", model: "", son4: a.slice(-4), tarih: "2026-11-24" } }),
      sil: async (k) => (cagri.push(`sil:${k}`), { ok: true, deger: undefined }),
      modeller: async () => (cagri.push("modeller"), { ok: true, deger: { saglayici: "nvidia", varsayilan: "", modeller: ["a", "b"], eforlar: ["low", "high"] } }),
      dene: async (se) => (cagri.push(`dene:${se.model ?? "-"}:${se.efor ?? "-"}`), { ok: true, deger: { model: se.model ?? "" } }),
    };
    const { oturum } = await kur({ kasa });
    expect(await oturum.anahtarDurumu()).toMatchObject({ ok: true, deger: { kendi: { son4: "ABCD" } } });
    expect(await oturum.anahtarKoy("  sk-ant-deneme-anahtari-0001-WXYZ  ", "kendi", { saglayici: "anthropic" })).toMatchObject({ ok: true, deger: { son4: "WXYZ", saglayici: "anthropic" } });
    expect(await oturum.anahtarSil("ofis")).toEqual({ ok: true, deger: undefined });
    expect(await oturum.modelSecenekleri()).toMatchObject({ ok: true, deger: { modeller: ["a", "b"] } });
    await oturum.modelSecimiYaz({ model: "b" });
    await oturum.modelSecimiYaz({ efor: "low" });
    expect(oturum.al().modelSecimi).toEqual({ model: "b", efor: "low" });
    await oturum.anahtarDene();
    expect(cagri).toEqual(["durum", "koy:kendi:32:anthropic", "sil:ofis", "modeller", "dene:b:low"]);
    const yok = await kur();
    expect(await yok.oturum.anahtarDurumu()).toEqual({ ok: false, kod: "anahtar_yok" });
  });
});
