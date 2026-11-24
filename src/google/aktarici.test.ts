import { describe, expect, it } from "vitest";
import { aktariciDurumu, anahtarDene, anahtarDurumu, anahtarKoy, anahtarSil, belgeAktarici, driveAktarici, klasorKimligi, modelAktarici, modelSecenekleri, sheetsAktarici } from "./aktarici";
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
  it("a streamed answer is handed over piece by piece; a named ending is the reason, a cut line is a lost connection", async () => {
    const akis = (...satirlar: string[]): Getir => async () => ({
      status: 200,
      json: async () => ({}),
      body: new ReadableStream<Uint8Array>({
        start(c) {
          for (const x of satirlar) c.enqueue(new TextEncoder().encode(x));
          c.close();
        },
      }),
    });
    const parcalar: string[] = [];
    const iyi = await sor(temizYap("Soru"), { modelTier: "default", akis: (p) => parcalar.push(p) }, modelAktarici(akis('{"c":1}\n{"p":"Sayın "}\n{"p":"Mah', 'keme"}\n{"bitti":true,"model":"m-1"}\n')));
    expect(iyi).toEqual({ ok: true, deger: { metin: "Sayın Mahkeme", model: "m-1" } });
    expect(parcalar).toEqual(["Sayın ", "Mahkeme"]);
    const yarim = (satir: string) => sor(temizYap("Soru"), { modelTier: "default", akis: () => undefined }, modelAktarici(akis('{"p":"ya"}\n', satir)));
    expect(await yarim('{"kod":"zaman_asimi"}\n')).toEqual({ ok: false, kod: "model_zaman_asimi" });
    expect(await yarim('{"kod":"durduruldu"}\n')).toEqual({ ok: false, kod: "claude_durduruldu" });
    expect(await yarim("")).toEqual({ ok: false, kod: "claude_ulasilamadi" });
  });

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

describe("documents through the relay", () => {
  it("a folder is asked by its id whether the sheet holds a link or an id", () => {
    expect(klasorKimligi("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing")).toBe("1AbCdEfGhIjKlMnOp");
    expect(klasorKimligi(" 1AbCdEfGhIjKlMnOp ")).toBe("1AbCdEfGhIjKlMnOp");
    expect(klasorKimligi("kisa")).toBe("");
    expect(klasorKimligi("")).toBe("");
  });

  it("lists a folder, searches, and reads a file's text", async () => {
    const adresler: string[] = [];
    const getir: Getir = async (url) => {
      adresler.push(url);
      if (url.includes("/liste")) return yanit(200, { klasor: { id: "k1klasor00000001", ad: "Dosya", ust: "ustklasor0000001", kok: { id: "kok", ad: "Müvekkiller", rol: "müvekkil kökü", buro: "KCD", yazma: true } }, ogeler: [{ id: "f1", ad: "Rapor.pdf", tur: "dosya", mime: "application/pdf", boyut: 10, degisti: "2026-11-20" }, { id: "a1", ad: "Alt", tur: "klasor" }, { ad: "kimliksiz" }] });
      if (url.includes("/ara")) return yanit(200, { ogeler: [{ id: "f1", ad: "Rapor.pdf", tur: "dosya", klasor: "k1klasor00000001", klasorAd: "Dosya" }] });
      if (url.includes("/metin")) return yanit(200, { id: "f1", ad: "Rapor.pdf", metin: "Metin", kisaltildi: true });
      return yanit(200, { kokler: [{ id: "kok", ad: "Müvekkiller", rol: "müvekkil kökü", buro: "KCD", yazma: true }] });
    };
    const b = belgeAktarici(getir);
    expect(await b.kokler()).toEqual({ ok: true, deger: [{ id: "kok", ad: "Müvekkiller", rol: "müvekkil kökü", buro: "KCD", yazma: true }] });
    const l = await b.liste("https://drive.google.com/drive/folders/k1klasor00000001");
    expect(l.ok && [l.deger.klasor.ust, l.deger.klasor.kok.ad, l.deger.ogeler.map((o) => [o.ad, o.tur])]).toEqual(["ustklasor0000001", "Müvekkiller", [["Rapor.pdf", "dosya"], ["Alt", "klasor"]]]);
    expect(await b.ara(" rapor ")).toMatchObject({ ok: true, deger: [{ id: "f1", klasorAd: "Dosya" }] });
    expect(await b.metin("f1")).toEqual({ ok: true, deger: { id: "f1", ad: "Rapor.pdf", metin: "Metin", kisaltildi: true } });
    expect(adresler).toEqual(["/aktarici/belge/kokler", "/aktarici/belge/liste?klasor=k1klasor00000001", "/aktarici/belge/ara?q=rapor", "/aktarici/belge/metin?id=f1"]);
    expect(await b.liste("")).toEqual({ ok: false, kod: "klasor_yok" });
  });

  it("outside the office's folders, a scan with no text, and a file too large each have their own answer", async () => {
    expect(await belgeAktarici(async () => yanit(403, { kod: "izin_yok" })).liste("k1klasor00000001")).toEqual({ ok: false, kod: "klasor_izin_yok" });
    expect(await belgeAktarici(async () => yanit(422, { kod: "okunamadi" })).metin("f1")).toEqual({ ok: false, kod: "belge_metinsiz" });
    expect(await belgeAktarici(async () => yanit(422, { kod: "buyuk" })).metin("f1")).toEqual({ ok: false, kod: "belge_buyuk" });
    expect(await belgeAktarici(async () => yanit(401, {})).kokler()).toEqual({ ok: false, kod: "giris_yok" });
  });

  it("the Drive plug adds a new file to the dosya's folder and can do nothing destructive", async () => {
    const govdeler: { url: string; govde: Record<string, unknown> }[] = [];
    const d = driveAktarici(async (url, init) => {
      govdeler.push({ url, govde: JSON.parse(init.body ?? "{}") as Record<string, unknown> });
      return yanit(200, { id: "yeni1", name: "Dilekçe.docx", mimeType: "x/y", webViewLink: "https://drive.google.com/file/d/yeni1/view" });
    });
    const y = await d.yukle({ ad: "Dilekçe.docx", ust: "https://drive.google.com/drive/folders/k1klasor00000001", bayt: new Uint8Array([104, 105]), mime: "x/y" });
    expect(y).toEqual({ ok: true, deger: { id: "yeni1", ad: "Dilekçe.docx", mime: "x/y", url: "https://drive.google.com/file/d/yeni1/view" } });
    expect(govdeler).toEqual([{ url: "/aktarici/belge/kaydet", govde: { klasor: "k1klasor00000001", ad: "Dilekçe.docx", mime: "x/y", icerik: "aGk=" } }]);
    expect(await d.yukle({ ad: "x", ust: "", bayt: new Uint8Array([1]), mime: "x/y" })).toEqual({ ok: false, kod: "klasor_yok" });
    expect((await d.copeAt("yeni1")).ok).toBe(false);
    expect((await d.kopyala("yeni1", "k", "x")).ok).toBe(false);
    expect(await driveAktarici(async () => yanit(403, { kod: "salt_okunur" })).yukle({ ad: "x", ust: "k1klasor00000001", bayt: new Uint8Array([1]), mime: "x/y" })).toEqual({ ok: false, kod: "klasor_disi" });
  });
});
