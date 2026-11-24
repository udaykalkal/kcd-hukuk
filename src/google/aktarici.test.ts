import { describe, expect, it } from "vitest";
import { aktariciDurumu, anahtarDene, anahtarDurumu, anahtarKoy, anahtarSil, modelAktarici, modelSecenekleri, sheetsAktarici } from "./aktarici";
import { sor } from "./claude";
import { temizYap } from "../cekirdek/temiz";
import type { Getir } from "./oauth";

const yanit = (status: number, govde: unknown) => ({ status, json: async () => govde });

describe("aktarıcı", () => {
  it("durum: yalnız açık bir evet aktarıcıdır", async () => {
    expect(await aktariciDurumu(async () => yanit(200, { aktarici: true, giris: true, baglanti: "abc" }))).toEqual({ giris: true, baglanti: "abc", kisi: null });
    expect(await aktariciDurumu(async () => yanit(200, { aktarici: true, kisi: "a@example.test" }))).toEqual({ giris: false, baglanti: null, kisi: "a@example.test" });
    expect(await aktariciDurumu(async () => yanit(404, {}))).toBeNull();
    expect(await aktariciDurumu(async () => yanit(200, { baska: 1 }))).toBeNull();
    expect(
      await aktariciDurumu(async () => ({
        status: 200,
        json: async () => {
          throw new Error("html");
        },
      })),
    ).toBeNull();
    expect(
      await aktariciDurumu(async () => {
        throw new Error("ağ");
      }),
    ).toBeNull();
  });

  it("Sheets istekleri aktarıcıya gider, Google'a doğrudan gitmez", async () => {
    const adresler: string[] = [];
    const getir: Getir = async (url) => {
      adresler.push(url);
      return yanit(200, { values: [["x"]] });
    };
    const s = await sheetsAktarici(getir).oku("dosya1", "A1");
    expect(s).toEqual({ ok: true, deger: [["x"]] });
    expect(adresler).toEqual(["/aktarici/sheets/v4/spreadsheets/dosya1/values/A1"]);
  });

  it("aktarıcıda giriş yoksa giris_yok", async () => {
    const s = await sheetsAktarici(async () => yanit(401, { kod: "giris_yok" })).oku("dosya1", "A1");
    expect(s).toMatchObject({ ok: false, kod: "giris_yok" });
  });
});

describe("model and keys through the relay", () => {
  it("a cleaned question goes to the relay's model route; the page sends no key", async () => {
    const istekler: { url: string; govde: unknown; basliklar: Record<string, string> }[] = [];
    const getir: Getir = async (url, init) => {
      istekler.push({ url, govde: init.body ? JSON.parse(init.body) : null, basliklar: init.headers });
      return yanit(200, { text: "Yanıt", model: "claude-opus-5-5" });
    };
    const s = await sor(temizYap("Soru"), { modelTier: "default", model: "claude-opus-5-5" }, modelAktarici(getir));
    expect(s).toEqual({ ok: true, deger: { metin: "Yanıt", model: "claude-opus-5-5" } });
    expect(istekler).toEqual([{ url: "/aktarici/model", govde: { istem: "Soru", model: "claude-opus-5-5" }, basliklar: { "content-type": "application/json" } }]);
  });

  it("an unclean body never reaches the relay", async () => {
    let cagri = 0;
    const s = await sor("ham metin", { modelTier: "default" }, modelAktarici(async () => (cagri++, yanit(200, {}))));
    expect(s).toEqual({ ok: false, kod: "temiz_degil" });
    expect(cagri).toBe(0);
  });

  it("no key, a refused key, a limit and an outage each get their own answer", async () => {
    const dene = async (durum: number) => (await sor(temizYap("Soru"), { modelTier: "default" }, modelAktarici(async () => yanit(durum, {}))));
    expect(await dene(409)).toEqual({ ok: false, kod: "anahtar_red" });
    expect(await dene(401)).toEqual({ ok: false, kod: "anahtar_red" });
    expect(await dene(429)).toEqual({ ok: false, kod: "claude_limit" });
    expect(await dene(502)).toEqual({ ok: false, kod: "claude_ulasilamadi" });
  });

  it("the person's model and effort travel with the question", async () => {
    const govdeler: unknown[] = [];
    const getir: Getir = async (_u, init) => (govdeler.push(JSON.parse(init.body ?? "{}")), yanit(200, { text: "ok" }));
    await sor(temizYap("Soru"), { modelTier: "default", model: "meta/llama-x", effort: "low" }, modelAktarici(getir));
    expect(govdeler).toEqual([{ istem: "Soru", model: "meta/llama-x", efor: "low" }]);
  });

  it("no model chosen, or a model the key cannot use, says so", async () => {
    const dene = async (kod: string) => sor(temizYap("Soru"), { modelTier: "default" }, modelAktarici(async () => yanit(422, { kod })));
    expect(await dene("model_sec")).toEqual({ ok: false, kod: "model_sec" });
    expect(await dene("model_yok")).toEqual({ ok: false, kod: "model_yok" });
    expect(await dene("model_reddetti")).toEqual({ ok: false, kod: "model_reddetti" });
  });

  it("key status shows the provider, the last four characters and the day, never the key", async () => {
    const d = await anahtarDurumu(async () => yanit(200, { kendi: { saglayici: "nvidia", model: "", son4: "ABCD", tarih: "2026-11-24", anahtar: "sizmamali" }, ofis: null, yonetici: true, saglayicilar: [{ id: "nvidia", ad: "NVIDIA" }, { id: 5 }] }));
    expect(d).toEqual({ ok: true, deger: { kendi: { saglayici: "nvidia", model: "", son4: "ABCD", tarih: "2026-11-24" }, ofis: null, yonetici: true, saglayicilar: [{ id: "nvidia", ad: "NVIDIA" }] } });
    expect(await anahtarDurumu(async () => yanit(401, {}))).toEqual({ ok: false, kod: "giris_yok" });
  });

  it("stores a key with its provider (or lets the relay recognise it) and removes it", async () => {
    const istekler: { url: string; yontem: string; govde: unknown }[] = [];
    const getir: Getir = async (url, init) => {
      istekler.push({ url, yontem: init.method, govde: init.body ? JSON.parse(init.body) : null });
      return yanit(200, { ozet: { saglayici: "openai", model: "", son4: "WXYZ", tarih: "2026-11-24" } });
    };
    expect(await anahtarKoy(getir, "sk-x", "ofis", { saglayici: "openai" })).toEqual({ ok: true, deger: { saglayici: "openai", model: "", son4: "WXYZ", tarih: "2026-11-24" } });
    await anahtarKoy(getir, "bir-anahtar", "kendi", { saglayici: "diger", taban: "https://api.example.test/v1" });
    expect(await anahtarSil(getir)).toEqual({ ok: true, deger: undefined });
    expect(istekler).toEqual([
      { url: "/aktarici/anahtar?kapsam=ofis", yontem: "put", govde: { anahtar: "sk-x", saglayici: "openai" } },
      { url: "/aktarici/anahtar?kapsam=kendi", yontem: "put", govde: { anahtar: "bir-anahtar", saglayici: "diger", taban: "https://api.example.test/v1" } },
      { url: "/aktarici/anahtar?kapsam=kendi", yontem: "delete", govde: null },
    ]);
    expect(await anahtarKoy(async () => yanit(400, {}), "kisa")).toEqual({ ok: false, kod: "anahtar_red" });
    expect(await anahtarKoy(async () => yanit(400, { kod: "saglayici_sec" }), "taninmayan")).toEqual({ ok: false, kod: "saglayici_sec" });
    expect(await anahtarKoy(async () => yanit(400, { kod: "adres_gecersiz" }), "x", "ofis", { saglayici: "diger", taban: "http://x" })).toEqual({ ok: false, kod: "adres_gecersiz" });
  });

  it("lists the models of the key in use and tests a choice", async () => {
    expect(await modelSecenekleri(async () => yanit(200, { saglayici: "nvidia", varsayilan: "", modeller: ["a", "b", 3], eforlar: ["low", "high"] }))).toEqual({ ok: true, deger: { saglayici: "nvidia", varsayilan: "", modeller: ["a", "b"], eforlar: ["low", "high"] } });
    expect(await modelSecenekleri(async () => yanit(409, {}))).toEqual({ ok: false, kod: "anahtar_yok" });
    const govdeler: unknown[] = [];
    expect(await anahtarDene(async (_u, init) => (govdeler.push(JSON.parse(init.body ?? "{}")), yanit(200, { calisiyor: true, model: "a" })), { model: "a", efor: "low" })).toEqual({ ok: true, deger: { model: "a" } });
    expect(govdeler).toEqual([{ model: "a", efor: "low" }]);
    expect(await anahtarDene(async () => yanit(422, { kod: "model_yok" }))).toEqual({ ok: false, kod: "model_yok" });
    expect(await anahtarDene(async () => yanit(401, { kod: "anahtar_red" }))).toEqual({ ok: false, kod: "anahtar_red" });
  });
});
