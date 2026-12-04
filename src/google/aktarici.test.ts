import { describe, expect, it } from "vitest";
import { aktariciDurumu, anahtarDene, anahtarDurumu, anahtarKoy, anahtarSil, anahtarYenile, belgeAktarici, driveAktarici, klasorKimligi, modelAktarici, modelSecenekleri, takvimAktarici } from "./aktarici";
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

  it("the job name goes to the relay as `is`, and no job sends no `is` field (C-3.7)", async () => {
    const govdeler: Record<string, unknown>[] = [];
    const getir: Getir = async (_url, init) => (govdeler.push(JSON.parse(init.body ?? "{}")), yanit(200, { text: "Yanıt" }));
    await sor(temizYap("Soru"), { modelTier: "default" }, modelAktarici(getir), undefined, "duzenle");
    await sor(temizYap("Soru"), { modelTier: "default" }, modelAktarici(getir));
    expect(govdeler[0]).toEqual({ istem: "Soru", is: "duzenle" });
    expect(govdeler[1]).toEqual({ istem: "Soru" });
    expect("is" in (govdeler[1] ?? {})).toBe(false);
  });

  it("19-KS-01: a role request names the role and no key or model; without a role the body is exactly today's", async () => {
    const govdeler: string[] = [];
    const getir: Getir = async (_u, init) => (govdeler.push(init.body ?? ""), yanit(200, { text: "ok", model: "m-9", rolAdi: "Hızlı", yedek: true }));
    const s = await sor(temizYap("Soru"), { modelTier: "default", rol: "hizli", model: "x", anahtar: "ofis:k1", effort: "low" }, modelAktarici(getir), undefined, "cevap");
    expect(JSON.parse(govdeler[0] ?? "{}")).toEqual({ istem: "Soru", is: "cevap", rol: "hizli", efor: "low" });
    expect(s).toEqual({ ok: true, deger: { metin: "ok", model: "m-9", rolAdi: "Hızlı", yedek: true } });
    // the lawyer's own key / an old key|model setting: byte for byte today's body
    await sor(temizYap("Soru"), { modelTier: "default", model: "meta/llama-x", effort: "low", anahtar: "kendi:a1" }, modelAktarici(getir));
    expect(govdeler[1]).toBe('{"istem":"Soru","model":"meta/llama-x","efor":"low","anahtar":"kendi:a1"}');
    // the screen's own estimate of the question travels apart from a chosen effort
    await sor(temizYap("Soru"), { modelTier: "default", rol: "hizli", effortHint: "high" }, modelAktarici(getir), undefined, "cevap");
    expect(JSON.parse(govdeler[2] ?? "{}")).toEqual({ istem: "Soru", is: "cevap", rol: "hizli", eforOnerisi: "high" });
  });

  it("19-KS-01: the stream's last line hands the role's name and the spare flag on", async () => {
    const akis = (...parcalar: string[]): Getir => async () => ({ status: 200, json: async () => ({}), body: new ReadableStream<Uint8Array>({ start(c) { for (const p of parcalar) c.enqueue(new TextEncoder().encode(p)); c.close(); } }) });
    const s = await sor(temizYap("Soru"), { modelTier: "default", rol: "hizli", akis: () => undefined }, modelAktarici(akis('{"p":"Ya"}\n{"bitti":true,"model":"m-2","rolAdi":"Hızlı","yedek":false}\n')));
    expect(s).toEqual({ ok: true, deger: { metin: "Ya", model: "m-2", rolAdi: "Hızlı" } });
    const y = await sor(temizYap("Soru"), { modelTier: "default", rol: "hizli", akis: () => undefined }, modelAktarici(akis('{"p":"Ya"}\n{"bitti":true,"model":"m-3","rolAdi":"Hızlı","yedek":true}\n')));
    expect(y).toEqual({ ok: true, deger: { metin: "Ya", model: "m-3", rolAdi: "Hızlı", yedek: true } });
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

  it("key status carries both lists and the limit, never the key", async () => {
    const o = { id: "k1", ad: "NVIDIA (ofis)", saglayici: "nvidia", model: "", son4: "ABCD", tarih: "2026-11-24" };
    const d = await anahtarDurumu(async () => yanit(200, { kendi: { ...o, anahtar: "sizmamali" }, ofis: null, kendiListe: [{ ...o, anahtar: "sizmamali" }, { id: "k2", son4: "WXYZ", tarih: "2026-11-25" }, { son4: 5 }], ofisListe: [], azami: 3, yonetici: true, saglayicilar: [{ id: "nvidia", ad: "NVIDIA" }, { id: 5 }] }));
    expect(d).toEqual({ ok: true, deger: { kendi: o, ofis: null, kendiListe: [o, { id: "k2", ad: "", saglayici: "", model: "", son4: "WXYZ", tarih: "2026-11-25" }], ofisListe: [], azami: 3, yonetici: true, saglayicilar: [{ id: "nvidia", ad: "NVIDIA" }] } });
    // an old relay sends only the first key of each owner: that is the whole list
    const eski = await anahtarDurumu(async () => yanit(200, { kendi: { saglayici: "nvidia", model: "", son4: "ABCD", tarih: "2026-11-24" }, ofis: null, yonetici: false, saglayicilar: [] }));
    expect(eski).toMatchObject({ ok: true, deger: { kendiListe: [{ son4: "ABCD", id: "" }], ofisListe: [], azami: 1 } });
    expect(await anahtarDurumu(async () => yanit(401, {}))).toEqual({ ok: false, kod: "giris_yok" });
  });

  it("19-SB-02: key health comes through typed; a malformed one is dropped, never guessed", async () => {
    const o = { id: "k1", ad: "A", saglayici: "nvidia", model: "", son4: "ABCD", tarih: "2026-11-24" };
    const d = await anahtarDurumu(async () => yanit(200, { kendi: null, ofis: null, kendiListe: [], ofisListe: [{ ...o, saglik: { durum: "reddedildi", zaman: "2026-11-24T10:00:00Z" } }, { ...o, id: "k2", saglik: null }, { ...o, id: "k3", saglik: { durum: "bilinmez" } }, { ...o, id: "k4" }], azami: 3, yonetici: true, saglayicilar: [] }));
    expect(d.ok && d.deger.ofisListe.map((x) => x.saglik)).toEqual([{ durum: "reddedildi", zaman: "2026-11-24T10:00:00Z" }, null, undefined, undefined]);
  });

  it("19-SB-02: renewing a key swaps the secret by id and says why it was refused", async () => {
    const istekler: { url: string; yontem: string; govde: unknown }[] = [];
    const yeniO = { id: "k1", ad: "A", saglayici: "nvidia", model: "", son4: "WXYZ", tarih: "2026-12-02" };
    const getir: Getir = async (url, init) => {
      istekler.push({ url, yontem: init.method, govde: init.body ? JSON.parse(init.body) : null });
      return yanit(200, { kaydedildi: true, id: "k1", ozet: yeniO, liste: [] });
    };
    expect(await anahtarYenile(getir, "k1", "yeni-anahtar", "ofis")).toEqual({ ok: true, deger: yeniO });
    expect(istekler).toEqual([{ url: "/aktarici/anahtar?kapsam=ofis", yontem: "put", govde: { id: "k1", anahtar: "yeni-anahtar", yenile: true } }]);
    const yen = (status: number, govde: unknown) => anahtarYenile(async () => yanit(status, govde), "k1", "x", "ofis");
    expect(await yen(400, { kod: "saglayici_uyumsuz" })).toEqual({ ok: false, kod: "saglayici_uyumsuz" });
    expect(await yen(409, { kod: "anahtar_yok" })).toEqual({ ok: false, kod: "anahtar_yok" });
    expect(await yen(409, { kod: "anahtar_var" })).toEqual({ ok: false, kod: "anahtar_var" });
    expect(await yen(403, { kod: "yonetici_degil" })).toEqual({ ok: false, kod: "yonetici_degil" });
    expect(await yen(401, {})).toEqual({ ok: false, kod: "giris_yok" });
    expect(await yen(500, {})).toEqual({ ok: false, kod: "baglanti_yok" });
  });

  it("adds a key beside the others with its name and provider (or lets the relay recognise it)", async () => {
    const istekler: { url: string; yontem: string; govde: unknown }[] = [];
    const getir: Getir = async (url, init) => {
      istekler.push({ url, yontem: init.method, govde: init.body ? JSON.parse(init.body) : null });
      return yanit(200, { kaydedildi: true, id: "k9", ozet: { id: "k9", ad: "Ofis", saglayici: "openai", model: "", son4: "WXYZ", tarih: "2026-11-24" }, liste: [] });
    };
    expect(await anahtarKoy(getir, "sk-x", "ofis", { saglayici: "openai", ad: " Ofis " })).toEqual({ ok: true, deger: { id: "k9", ad: "Ofis", saglayici: "openai", model: "", son4: "WXYZ", tarih: "2026-11-24" } });
    await anahtarKoy(getir, "bir-anahtar", "kendi", { saglayici: "diger", taban: "https://api.example.test/v1" });
    await anahtarKoy(getir, "bir-anahtar");
    expect(istekler).toEqual([
      { url: "/aktarici/anahtar?kapsam=ofis", yontem: "put", govde: { anahtar: "sk-x", ekle: true, ad: "Ofis", saglayici: "openai" } },
      { url: "/aktarici/anahtar?kapsam=kendi", yontem: "put", govde: { anahtar: "bir-anahtar", ekle: true, saglayici: "diger", taban: "https://api.example.test/v1" } },
      { url: "/aktarici/anahtar?kapsam=kendi", yontem: "put", govde: { anahtar: "bir-anahtar", ekle: true } },
    ]);
  });

  it("each refusal of adding a key has its own code", async () => {
    const koy = (status: number, govde: unknown, kapsam: "kendi" | "ofis" = "kendi") => anahtarKoy(async () => yanit(status, govde), "x", kapsam, {});
    expect(await koy(400, {})).toEqual({ ok: false, kod: "anahtar_red" });
    expect(await koy(400, { kod: "anahtar_bicimi" })).toEqual({ ok: false, kod: "anahtar_red" });
    expect(await koy(400, { kod: "saglayici_sec" })).toEqual({ ok: false, kod: "saglayici_sec" });
    expect(await koy(400, { kod: "adres_gecersiz" })).toEqual({ ok: false, kod: "adres_gecersiz" });
    expect(await koy(403, { kod: "yonetici_degil" }, "ofis")).toEqual({ ok: false, kod: "yonetici_degil" });
    expect(await koy(409, { kod: "anahtar_var" })).toEqual({ ok: false, kod: "anahtar_var" });
    expect(await koy(409, { kod: "anahtar_cok" })).toEqual({ ok: false, kod: "anahtar_cok" });
    expect(await koy(401, {})).toEqual({ ok: false, kod: "giris_yok" });
    expect(await koy(500, {})).toEqual({ ok: false, kod: "baglanti_yok" });
  });

  it("a key store that cannot be reached says so for reading, adding and removing", async () => {
    const durum = await anahtarDurumu(async () => yanit(200, { kendi: null, ofis: null, kendiListe: [], ofisListe: [], azami: 8, yonetici: true, saglayicilar: [], kasaOkunamadi: true }));
    expect(durum).toMatchObject({ ok: true, deger: { yonetici: true, kasaOkunamadi: true } });
    const getir: Getir = async () => yanit(503, { kod: "anahtar_kasasi" });
    expect(await anahtarKoy(getir, "x", "ofis", {})).toEqual({ ok: false, kod: "anahtar_kasasi" });
    expect(await anahtarSil(getir, "ofis", "k1")).toEqual({ ok: false, kod: "anahtar_kasasi" });
  });

  it("removes one key by id and scope, or (no id) all of an owner's", async () => {
    const istekler: { url: string; yontem: string }[] = [];
    const getir: Getir = async (url, init) => (istekler.push({ url, yontem: init.method }), yanit(200, { silindi: true, liste: [] }));
    expect(await anahtarSil(getir, "ofis", "k2")).toEqual({ ok: true, deger: undefined });
    expect(await anahtarSil(getir, "kendi", "a/b")).toEqual({ ok: true, deger: undefined });
    expect(await anahtarSil(getir)).toEqual({ ok: true, deger: undefined });
    expect(istekler).toEqual([
      { url: "/aktarici/anahtar?id=k2&kapsam=ofis", yontem: "delete" },
      { url: "/aktarici/anahtar?id=a%2Fb&kapsam=kendi", yontem: "delete" },
      { url: "/aktarici/anahtar?kapsam=kendi", yontem: "delete" },
    ]);
    expect(await anahtarSil(async () => yanit(404, { kod: "anahtar_yok" }), "kendi", "zz")).toEqual({ ok: false, kod: "anahtar_yok" });
    expect(await anahtarSil(async () => yanit(403, { kod: "yonetici_degil" }), "ofis", "k1")).toEqual({ ok: false, kod: "yonetici_degil" });
    expect(await anahtarSil(async () => yanit(401, {}), "kendi", "k1")).toEqual({ ok: false, kod: "giris_yok" });
    expect(await anahtarSil(async () => yanit(500, {}), "kendi", "k1")).toEqual({ ok: false, kod: "baglanti_yok" });
  });

  it("lists the models of every key this person may use, one group per key, and tests a choice", async () => {
    const m = await modelSecenekleri(async () => yanit(200, { saglayici: "nvidia", varsayilan: "", modeller: ["a", "b", 3], eforlar: ["low", "high"], gruplar: [{ anahtar: "kendi:k1", kapsam: "kendi", ad: "Benim", saglayici: "nvidia", son4: "ABCD", varsayilan: "a", modeller: ["a", "b", 7] }, { anahtar: "ofis:k2", kapsam: "ofis", ad: "", saglayici: "openai", son4: "WXYZ", varsayilan: "", modeller: [] }, { ad: "anahtarsız" }] }));
    expect(m).toEqual({ ok: true, deger: { saglayici: "nvidia", varsayilan: "", modeller: ["a", "b"], eforlar: ["low", "high"], gruplar: [{ anahtar: "kendi:k1", kapsam: "kendi", ad: "Benim", saglayici: "nvidia", son4: "ABCD", varsayilan: "a", modeller: ["a", "b"] }, { anahtar: "ofis:k2", kapsam: "ofis", ad: "", saglayici: "openai", son4: "WXYZ", varsayilan: "", modeller: [] }] } });
    expect(await modelSecenekleri(async () => yanit(200, { saglayici: "nvidia", modeller: ["a"] }))).toMatchObject({ ok: true, deger: { gruplar: [] } });
    expect(await modelSecenekleri(async () => yanit(409, {}))).toEqual({ ok: false, kod: "anahtar_yok" });
    const govdeler: unknown[] = [];
    expect(await anahtarDene(async (_u, init) => (govdeler.push(JSON.parse(init.body ?? "{}")), yanit(200, { calisiyor: true, model: "a" })), { anahtar: "ofis:k2", model: "a", efor: "low" })).toEqual({ ok: true, deger: { model: "a" } });
    expect(govdeler).toEqual([{ anahtar: "ofis:k2", model: "a", efor: "low" }]);
    expect(await anahtarDene(async () => yanit(422, { kod: "model_yok" }))).toEqual({ ok: false, kod: "model_yok" });
    expect(await anahtarDene(async () => yanit(401, { kod: "anahtar_red" }))).toEqual({ ok: false, kod: "anahtar_red" });
    expect(await anahtarDene(async () => yanit(409, { kod: "anahtar_yok" }), { anahtar: "kendi:yok" })).toEqual({ ok: false, kod: "anahtar_yok" });
  });

  it("a question names its key when the person chose one", async () => {
    const govdeler: Record<string, unknown>[] = [];
    const host = modelAktarici(async (_u, init) => (govdeler.push(JSON.parse(init.body ?? "{}") as Record<string, unknown>), yanit(200, { text: "Tamam", model: "a" })));
    await sor(temizYap("Soru"), { modelTier: "default", model: "a", anahtar: "ofis:k2" }, host);
    await sor(temizYap("Soru"), { modelTier: "default" }, host);
    expect(govdeler[0]).toMatchObject({ model: "a", anahtar: "ofis:k2" });
    expect(govdeler[1]).not.toHaveProperty("anahtar");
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

  it("the Drive plug reads the bytes of a Word or UYAP file through the relay (a protected template is opened from them)", async () => {
    const istekler: string[] = [];
    const d = driveAktarici(async (url, init) => {
      istekler.push(`${init.method.toUpperCase()} ${url}`);
      return { status: 200, json: async () => ({}), arrayBuffer: async () => new Uint8Array([80, 75, 3, 4]).buffer };
    });
    expect(await d.oku("sablonDosyasi01")).toEqual({ ok: true, deger: new Uint8Array([80, 75, 3, 4]) });
    expect(istekler).toEqual(["GET /aktarici/belge/bayt?id=sablonDosyasi01"]);
  });

  it("each refusal of a read has its own answer", async () => {
    const dene = (status: number, kod?: string) => driveAktarici(async () => yanit(status, kod ? { kod } : {})).oku("sablonDosyasi01");
    expect(await dene(401, "giris_yok")).toEqual({ ok: false, kod: "giris_yok" });
    expect(await dene(403, "izin_yok")).toEqual({ ok: false, kod: "klasor_izin_yok" });
    expect(await dene(422, "buyuk")).toEqual({ ok: false, kod: "belge_buyuk" });
    expect(await dene(422, "okunamadi")).toEqual({ ok: false, kod: "belge_metinsiz" });
    expect(await dene(502, "baglanti_yok")).toEqual({ ok: false, kod: "baglanti_yok" });
    expect(await driveAktarici(async () => { throw new Error("ag"); }).oku("sablonDosyasi01")).toEqual({ ok: false, kod: "baglanti_yok" });
  });

  it("opens a folder with subfolders: the request, and the answer read as plain data", async () => {
    const govdeler: { url: string; govde: Record<string, unknown> }[] = [];
    const b = belgeAktarici(async (url, init) => {
      govdeler.push({ url, govde: JSON.parse(init.body ?? "{}") as Record<string, unknown> });
      return yanit(200, { id: "yeniklasor0001", ad: "D-1 · Konu", yeni: true, adres: "https://drive.google.com/drive/folders/yeniklasor0001", alt: [{ id: "alt0000000001", ad: "1- Dilekçelerimiz", yeni: true }, { ad: "kimliksiz" }] });
    });
    const s = await b.klasorAc?.({ ust: "https://drive.google.com/drive/folders/k1klasor00000001", ad: " D-1 · Konu ", alt: ["1- Dilekçelerimiz", " "] });
    expect(s).toEqual({ ok: true, deger: { id: "yeniklasor0001", ad: "D-1 · Konu", yeni: true, adres: "https://drive.google.com/drive/folders/yeniklasor0001", alt: [{ id: "alt0000000001", ad: "1- Dilekçelerimiz", yeni: true }] } });
    expect(govdeler).toEqual([{ url: "/aktarici/belge/klasor", govde: { ust: "k1klasor00000001", ad: "D-1 · Konu", alt: ["1- Dilekçelerimiz"] } }]);
  });

  it("each refusal of the folder route has its own answer", async () => {
    const dene = (status: number, kod?: string) => belgeAktarici(async () => yanit(status, kod ? { kod } : {})).klasorAc?.({ ust: "k1klasor00000001", ad: "X" });
    expect(await dene(400, "klasor_yok")).toEqual({ ok: false, kod: "klasor_yok" });
    expect(await dene(400, "belge_bos")).toEqual({ ok: false, kod: "klasor_adi_bos" });
    expect(await dene(401, "giris_yok")).toEqual({ ok: false, kod: "giris_yok" });
    expect(await dene(403, "izin_yok")).toEqual({ ok: false, kod: "klasor_izin_yok" });
    expect(await dene(403, "salt_okunur")).toEqual({ ok: false, kod: "klasor_salt_okunur" });
    expect(await dene(404, "klasor_bulunamadi")).toEqual({ ok: false, kod: "klasor_bulunamadi" });
    expect(await dene(502, "baglanti_yok")).toEqual({ ok: false, kod: "baglanti_yok" });
    expect(await belgeAktarici(async () => { throw new Error("ag"); }).klasorAc?.({ ust: "k1klasor00000001", ad: "X" })).toEqual({ ok: false, kod: "baglanti_yok" });
  });

  it("asks nothing of the relay for a missing parent or an empty name", async () => {
    let cagri = 0;
    const b = belgeAktarici(async () => { cagri += 1; return yanit(200, {}); });
    expect(await b.klasorAc?.({ ust: "", ad: "X" })).toEqual({ ok: false, kod: "klasor_yok" });
    expect(await b.klasorAc?.({ ust: "k1klasor00000001", ad: "  " })).toEqual({ ok: false, kod: "klasor_adi_bos" });
    expect(cagri).toBe(0);
  });
});

describe("calendar through the relay", () => {
  it("sends Google's own event calls to the relay's calendar door and holds no token of its own", async () => {
    const istekler: { url: string; yontem: string; yetki: string | undefined }[] = [];
    const getir: Getir = async (url, init) => {
      istekler.push({ url, yontem: init.method, yetki: init.headers.authorization });
      return { status: 200, json: async () => ({ id: "olay1", items: [] }) };
    };
    const t = takvimAktarici(getir);
    expect(await t.listele("kcd@example.test", "2026-11-24", "2026-12-08")).toMatchObject({ ok: true });
    expect(istekler[0]?.url.startsWith("/aktarici/takvim/v3/calendars/kcd%40example.test/events?")).toBe(true);
    expect(istekler[0]?.yetki).toBe("Bearer aktarici");
  });
});
