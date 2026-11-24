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

  it("the key vault is reached only through the session", async () => {
    const cagri: string[] = [];
    const kasa: AnahtarKasasi = {
      durum: async () => (cagri.push("durum"), { ok: true, deger: { kendi: { son4: "ABCD", tarih: "2026-11-24" }, ofis: null, yonetici: false } }),
      koy: async (a, k) => (cagri.push(`koy:${k}:${a.length}`), { ok: true, deger: { son4: a.slice(-4), tarih: "2026-11-24" } }),
      sil: async (k) => (cagri.push(`sil:${k}`), { ok: true, deger: undefined }),
    };
    const { oturum } = await kur({ kasa });
    expect(await oturum.anahtarDurumu()).toMatchObject({ ok: true, deger: { kendi: { son4: "ABCD" } } });
    expect(await oturum.anahtarKoy("  sk-ant-deneme-anahtari-0001-WXYZ  ", "kendi")).toEqual({ ok: true, deger: { son4: "WXYZ", tarih: "2026-11-24" } });
    expect(await oturum.anahtarSil("ofis")).toEqual({ ok: true, deger: undefined });
    expect(cagri).toEqual(["durum", "koy:kendi:32", "sil:ofis"]);
    const yok = await kur();
    expect(await yok.oturum.anahtarDurumu()).toEqual({ ok: false, kod: "anahtar_yok" });
  });
});
