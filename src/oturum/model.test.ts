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
      durum: async () => (cagri.push("durum"), { ok: true, deger: { kendi: { id: "k1", ad: "", saglayici: "nvidia", model: "", son4: "ABCD", tarih: "2026-11-24" }, ofis: null, kendiListe: [], ofisListe: [], azami: 3, yonetici: false, saglayicilar: [] } }),
      koy: async (a, k, se) => (cagri.push(`koy:${k}:${a.length}:${se?.saglayici ?? "-"}`), { ok: true, deger: { id: "k2", ad: se?.ad ?? "", saglayici: se?.saglayici ?? "", model: "", son4: a.slice(-4), tarih: "2026-11-24" } }),
      sil: async (k, id) => (cagri.push(`sil:${k}:${id ?? "-"}`), { ok: true, deger: undefined }),
      yenile: async (id, a, k) => (cagri.push(`yenile:${k}:${id}:${a.length}`), { ok: true, deger: null }),
      modeller: async () => (cagri.push("modeller"), { ok: true, deger: { saglayici: "nvidia", varsayilan: "", modeller: ["a", "b"], eforlar: ["low", "high"], gruplar: [] } }),
      dene: async (se) => (cagri.push(`dene:${se.model ?? "-"}:${se.efor ?? "-"}`), { ok: true, deger: { model: se.model ?? "" } }),
    };
    const { oturum } = await kur({ kasa });
    expect(await oturum.anahtarDurumu()).toMatchObject({ ok: true, deger: { kendi: { son4: "ABCD" } } });
    expect(await oturum.anahtarKoy("  sk-ant-deneme-anahtari-0001-WXYZ  ", "kendi", { saglayici: "anthropic" })).toMatchObject({ ok: true, deger: { son4: "WXYZ", saglayici: "anthropic" } });
    expect(await oturum.anahtarSil("ofis", "k2")).toEqual({ ok: true, deger: undefined });
    expect(await oturum.anahtarYenile("k2", "  yeni-anahtar-0002  ", "ofis")).toEqual({ ok: true, deger: null });
    expect(await oturum.modelSecenekleri()).toMatchObject({ ok: true, deger: { modeller: ["a", "b"] } });
    await oturum.modelSecimiYaz({ model: "b" });
    await oturum.modelSecimiYaz({ efor: "low" });
    expect(oturum.al().modelSecimi).toEqual({ model: "b", efor: "low" });
    await oturum.anahtarDene();
    expect(cagri).toEqual(["durum", "koy:kendi:32:anthropic", "sil:ofis:k2", "yenile:ofis:k2:17", "modeller", "dene:b:low"]);
    const yok = await kur();
    expect(await yok.oturum.anahtarDurumu()).toEqual({ ok: false, kod: "anahtar_yok" });
  });

  it("the chosen key goes with the question and is kept on this device", async () => {
    const secenekler: unknown[] = [];
    const sheets = sheetsSahte();
    sahteOfisKur(sheets, []);
    const depo = depoSahte();
    await isaretciSec(depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
    const kaynak = { depo, sheets: async () => sheets, simdi: () => new Date("2026-11-23T07:00:00Z"), uuid: () => "u1", cihaz: "test", kimlik: async () => "ayse@example.test", otomatikBaglan: true, model: () => ({ sample: async (_i: string, se: unknown) => (secenekler.push(se), { text: "ok" }) }) };
    const ilk = oturumKur(kaynak);
    await ilk.ac();
    await ilk.modelSecimiYaz({ anahtar: "ofis:k2", model: "m1" });
    await ilk.asistanSor("Soru");
    expect(secenekler.at(-1)).toEqual({ modelTier: "default", model: "m1", anahtar: "ofis:k2" });
    const sonra = oturumKur(kaynak);
    await sonra.ac();
    expect(sonra.al().modelSecimi).toEqual({ model: "m1", efor: "", anahtar: "ofis:k2" });
  });

  it("a stored choice naming a removed key falls back to the first key, once", async () => {
    const grup = (anahtar: string, ad: string, varsayilan: string) => ({ anahtar, kapsam: "kendi" as const, ad, saglayici: "nvidia", son4: "ABCD", varsayilan, modeller: [varsayilan] });
    let gruplar = [grup("kendi:k1", "Birinci", "m1"), grup("kendi:k2", "İkinci", "m2")];
    const kasa: AnahtarKasasi = {
      durum: async () => ({ ok: false, kod: "anahtar_yok" }),
      koy: async () => ({ ok: true, deger: null }),
      sil: async () => ({ ok: true, deger: undefined }),
      yenile: async () => ({ ok: true, deger: null }),
      modeller: async () => ({ ok: true, deger: { saglayici: "nvidia", varsayilan: "m1", modeller: ["m1"], eforlar: [], gruplar } }),
      dene: async (se) => ({ ok: true, deger: { model: `${se.anahtar}|${se.model}` } }),
    };
    const { oturum } = await kur({ kasa });
    await oturum.modelSecimiYaz({ anahtar: "kendi:k2", model: "m2" });
    const once = await oturum.modelSecenekleri();
    expect(once).toMatchObject({ ok: true, deger: { gruplar: [{ anahtar: "kendi:k1" }, { anahtar: "kendi:k2" }] } });
    expect(once.ok && once.deger.bildirim).toBeUndefined();
    gruplar = [grup("kendi:k1", "Birinci", "m1")];
    const s = await oturum.modelSecenekleri();
    expect(s).toMatchObject({ ok: true, deger: { bildirim: "Seçili anahtar kaldırılmış; Birinci kullanılıyor." } });
    expect(oturum.al().modelSecimi).toMatchObject({ anahtar: "kendi:k1", model: "m1" });
    const yine = await oturum.modelSecenekleri();
    expect(yine.ok && yine.deger.bildirim).toBeUndefined();
    // the test call carries the chosen key
    expect(await oturum.anahtarDene()).toEqual({ ok: true, deger: { model: "kendi:k1|m1" } });
  });
});


describe("privacy gate through the session (audit M-04)", () => {
  async function kurModel(sample: (istem: string) => Promise<{ text: string }>) {
    const sheets = sheetsSahte();
    sahteOfisKur(sheets, []);
    const depo = depoSahte();
    await isaretciSec(depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
    let n = 0;
    const o = oturumKur({ depo, sheets: async () => sheets, simdi: () => new Date("2026-11-23T07:00:00Z"), uuid: () => `u${++n}`, cihaz: "test", kimlik: async () => "ayse@example.test", otomatikBaglan: true, model: () => ({ sample }) });
    await o.ac();
    return o;
  }

  it("an IBAN and a phone in the question never leave, and come back in the answer", async () => {
    const gidenler: string[] = [];
    const o = await kurModel(async (istem) => {
      gidenler.push(istem);
      return { text: "Ödeme [IBAN-1] hesabına, arama [TELEFON-1] numarasına." };
    });
    const s = await o.asistanSor("Hesap TR33 0006 1005 1978 6457 8413 26, tel 0532 123 45 67: yazı yaz");
    expect(gidenler[0]).not.toContain("0006 1005");
    expect(gidenler[0]).not.toContain("123 45 67");
    expect(s).toEqual({ ok: true, deger: { metin: "Ödeme TR33 0006 1005 1978 6457 8413 26 hesabına, arama 0532 123 45 67 numarasına.", model: expect.any(String) } });
  });
});

describe("19-KS-01: the page sends the role (C-rol)", () => {
  const ROLLER = JSON.stringify({ roller: [{ id: "hizli", ad: "Hızlı", varsayilanEfor: "ise_gore", adaylar: [{ saglayici: "anthropic", model: "claude-a", ucretli: false }] }, { id: "ayrintili", ad: "Ayrıntılı", varsayilanEfor: "high", adaylar: [{ saglayici: "anthropic", model: "claude-b", ucretli: true }] }] });
  async function kurRol(rolAyari: string | null) {
    const sheets = sheetsSahte();
    sahteOfisKur(sheets, []);
    const depo = depoSahte();
    await isaretciSec(depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-11-23T07:00:00Z"));
    const secenekler: Record<string, unknown>[] = [];
    let n = 0;
    const oturum = oturumKur({ depo, sheets: async () => sheets, simdi: () => new Date("2026-11-23T07:00:00Z"), uuid: () => `u${++n}`, cihaz: "test", kimlik: async () => "ayse@example.test", otomatikBaglan: true, model: () => ({ sample: async (_i: string, se: unknown) => (secenekler.push(se as Record<string, unknown>), { text: "ok", model: "claude-b", rolAdi: "Ayrıntılı", yedek: true }) }) });
    await oturum.ac();
    if (rolAyari !== null) expect((await oturum.komut("ayarYaz", { komutId: "r1", anahtar: "asistanModelleri", deger: rolAyari })).yanit).toMatchObject({ durum: "yazildi" });
    return { oturum, secenekler };
  }

  it("a chosen role is the only thing named; the answer's role name and spare flag are kept for the screen", async () => {
    const { oturum, secenekler } = await kurRol(ROLLER);
    await oturum.modelSecimiYaz({ model: "rol:ayrintili", efor: "low", anahtar: "ofis:eski" });
    const s = await oturum.modelSor({ is: "cevap", soru: "Soru", belgeler: [] });
    expect(secenekler.at(-1)).toEqual({ modelTier: "default", rol: "ayrintili", effort: "low" });
    expect(s).toMatchObject({ ok: true, deger: { model: "claude-b", rolAdi: "Ayrıntılı", yedek: true } });
    if (!s.ok) return;
    expect(oturum.yanitRolu(s.deger.iz)).toEqual({ model: "claude-b", rolAdi: "Ayrıntılı", yedek: true });
    expect(oturum.yanitRolu("bilinmeyen")).toBeNull();
  });

  it("a role the office no longer has is never sent: the first role stands in, and with no roles the old request stays", async () => {
    const { oturum, secenekler } = await kurRol(ROLLER);
    await oturum.modelSecimiYaz({ model: "rol:silinmis" });
    await oturum.modelSor({ is: "cevap", soru: "Soru", belgeler: [] });
    expect(secenekler.at(-1)).toEqual({ modelTier: "default", rol: "hizli" });
    const yok = await kurRol(null);
    await yok.oturum.modelSecimiYaz({ model: "rol:hizli" });
    await yok.oturum.modelSor({ is: "cevap", soru: "Soru", belgeler: [] });
    expect(yok.secenekler.at(-1)).toEqual({ modelTier: "default" });
  });

  it("nothing chosen under the new roles setting uses the first role; the person's own key or model is exactly today's request", async () => {
    const { oturum, secenekler } = await kurRol(ROLLER);
    await oturum.modelSor({ is: "cevap", soru: "Soru", belgeler: [] });
    expect(secenekler.at(-1)).toEqual({ modelTier: "default", rol: "hizli" });
    await oturum.modelSecimiYaz({ model: "meta/llama-x", anahtar: "kendi:a1", efor: "" });
    await oturum.modelSor({ is: "cevap", soru: "Soru", belgeler: [] });
    expect(secenekler.at(-1)).toEqual({ modelTier: "default", model: "meta/llama-x", anahtar: "kendi:a1" });
  });
});
