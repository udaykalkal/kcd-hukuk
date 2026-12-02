import { describe, expect, it } from "vitest";
import { adresTemizle, ictihatAktarici, ictihatRest, ictihatSahte } from "./ictihat";

describe("ictihatRest", () => {
  const cevap = (status: number, govde: unknown) => ({ status, json: async () => govde });
  it("sends the key, the search words and the filters, and reads the results", async () => {
    let url = "";
    let yetki = "";
    const p = ictihatRest({ adres: "127.0.0.1:8765/", anahtar: "k1" }, async (u, init) => {
      url = u;
      yetki = init.headers.authorization ?? "";
      return cevap(200, { sonuclar: [{ kimlik: "emsal:1", kaynak: "emsal", mahkeme: "x", esas: "1", karar: "2", tarih: "t", parca: "p", uzunluk: 1 }] });
    });
    const r = await p.ara({ q: "kira bedeli", kaynak: ["emsal", "yargitay"], mahkeme: "ticaret", yilBas: 2020, limit: 5 });
    expect(r.ok && r.deger[0]?.kimlik).toBe("emsal:1");
    expect(url).toBe("http://127.0.0.1:8765/ara?q=kira%20bedeli&kaynak=emsal%2Cyargitay&mahkeme=ticaret&yil_bas=2020&limit=5");
    expect(yetki).toBe("Bearer k1");
  });
  it("a decision with an empty esas, karar, court or date (null in the data file) arrives with empty text, never null", async () => {
    const p = ictihatAktarici(async () => ({
      status: 200,
      json: async () => ({ sonuclar: [{ kimlik: "emsal:9", kaynak: "emsal", mahkeme: null, esas: null, karar: null, tarih: null, parca: null, uzunluk: 0, puan: 3 }] }),
    }));
    const r = await p.ara({ q: "kira" });
    expect(r.ok && r.deger[0]).toMatchObject({ kimlik: "emsal:9", mahkeme: "", esas: "", karar: "", tarih: "", parca: "" });
  });
  it("a single decision read in full also arrives with empty text where the data file had null", async () => {
    const p = ictihatAktarici(async () => ({ status: 200, json: async () => ({ kimlik: "emsal:9", mahkeme: null, esas: null, karar: null, tarih: null, metin: "Metin." }) }));
    const r = await p.karar("emsal:9");
    expect(r.ok && r.deger).toMatchObject({ kimlik: "emsal:9", mahkeme: "", esas: "", karar: "", tarih: "", metin: "Metin." });
  });
  it("a 503 saying the machine sleeps is its own answer, any other 503 stays 'not set up'", async () => {
    const uyuyor = ictihatAktarici(async () => ({ status: 503, json: async () => ({ kod: "ictihat_uyuyor" }) }));
    expect(await uyuyor.ara({ q: "kira" })).toEqual({ ok: false, kod: "ictihat_uyuyor" });
    expect(await uyuyor.durum()).toEqual({ ok: false, kod: "ictihat_uyuyor" });
  });
  it("passes the abort signal on to the request and answers unreachable once it is aborted", async () => {
    let verilen: AbortSignal | undefined;
    const p = ictihatRest({ adres: "http://x", anahtar: "k" }, (_u, init) => {
      verilen = init.signal;
      return new Promise((_coz, red) => init.signal?.addEventListener("abort", () => red(new Error("abort"))));
    });
    const kes = new AbortController();
    const bekle = p.ara({ q: "kira", sinyal: kes.signal });
    expect(verilen).toBe(kes.signal);
    kes.abort();
    expect(await bekle).toMatchObject({ ok: false, kod: "ictihat_ulasilamiyor" });
  });
  it("401 is a wrong key, 507 a full disk, anything else or no answer is unreachable", async () => {
    const yap = (s: number) => ictihatRest({ adres: "http://x", anahtar: "k" }, async () => cevap(s, {}));
    expect(await yap(401).durum()).toMatchObject({ ok: false, kod: "ictihat_yetkisiz" });
    expect(await yap(507).indir("yargitay")).toMatchObject({ ok: false, kod: "ictihat_disk" });
    expect(await yap(500).durum()).toMatchObject({ ok: false, kod: "ictihat_ulasilamiyor" });
    const kopuk = ictihatRest({ adres: "http://x", anahtar: "k" }, async () => {
      throw new Error("ağ");
    });
    expect(await kopuk.durum()).toMatchObject({ ok: false, kod: "ictihat_ulasilamiyor" });
    expect(await ictihatRest({ adres: "", anahtar: "k" }, async () => cevap(200, {})).durum()).toMatchObject({ ok: false, kod: "ictihat_ayarsiz" });
  });
  it("the address is cleaned", () => {
    expect(adresTemizle(" 192.168.1.5:8765/ ")).toBe("http://192.168.1.5:8765");
    expect(adresTemizle("https://a.b/")).toBe("https://a.b");
    expect(adresTemizle("")).toBe("");
  });
});

describe("ictihatSahte", () => {
  it("finds nothing before a source is downloaded, and something after", async () => {
    const f = ictihatSahte();
    expect(await f.ara({ q: "kira" })).toEqual({ ok: true, deger: [] });
    await f.indir("yargitay");
    f.ilerlet();
    f.ilerlet();
    const r = await f.ara({ q: "kira bedeli" });
    expect(r.ok && r.deger.map((x) => x.kimlik)).toEqual(["yargitay:1"]);
    await f.kaldir("yargitay");
    expect(await f.ara({ q: "kira" })).toEqual({ ok: true, deger: [] });
  });
});

describe("through the office relay", () => {
  it("asks the relay's own route and sends no key and no address of the search machine", async () => {
    const istekler: { url: string; basliklar: Record<string, string> }[] = [];
    const p = ictihatAktarici(async (url, init) => {
      istekler.push({ url, basliklar: init.headers });
      return { status: 200, json: async () => ({ sonuclar: [] }) };
    });
    expect(await p.ara({ q: "kira tespiti" })).toEqual({ ok: true, deger: [] });
    expect(istekler).toEqual([{ url: "/aktarici/ictihat/ara?q=kira%20tespiti", basliklar: {} }]);
  });

  it("no search machine yet, or a member trying an owner's action, each say so", async () => {
    expect(await ictihatAktarici(async () => ({ status: 503, json: async () => ({}) })).durum()).toEqual({ ok: false, kod: "ictihat_ayarsiz" });
    expect(await ictihatAktarici(async () => ({ status: 403, json: async () => ({}) })).indir("yargitay")).toEqual({ ok: false, kod: "ictihat_yetkisiz" });
  });
});

describe("karar ekleme through the relay", () => {
  const cevap = (status: number, govde: unknown) => ({ status, json: async () => govde });
  it("previews with ?onizle=1, brings the file's text back, and adds exactly what was shown", async () => {
    const istekler: { url: string; yontem: string | undefined; govde: unknown }[] = [];
    const p = ictihatAktarici(async (url, init) => {
      istekler.push({ url, yontem: init.method, govde: init.body ? JSON.parse(init.body) : null });
      return url.includes("onizle") ? cevap(200, { onizleme: { kunye: { mahkeme: "Yargıtay", daire: "", esas: "2022/1", karar: "2023/2", tarih: "2023-05-03" }, ozet: "özet", metinsiz: false }, metin: "tam metin", ayni: "ofis:4", arsivde: true }) : cevap(200, { id: "ofis:9" });
    });
    const o = await p.kararOnizle({ dosyaId: "dosya123456", dosyaNo: "D-0001" });
    expect(o).toEqual({ ok: true, deger: { kunye: { mahkeme: "Yargıtay", daire: "", esas: "2022/1", karar: "2023/2", tarih: "2023-05-03" }, ozet: "özet", metinsiz: false, metin: "tam metin", ayni: "ofis:4", arsivde: true } });
    expect(await p.kararEkle({ metin: "tam metin" })).toEqual({ ok: true, deger: { id: "ofis:9" } });
    expect(istekler.map((i) => [i.url, i.yontem])).toEqual([["/aktarici/ictihat/karar?onizle=1", "POST"], ["/aktarici/ictihat/karar", "POST"]]);
    expect(istekler[0]?.govde).toEqual({ dosyaId: "dosya123456", dosyaNo: "D-0001" }); // the relay says who; the page never claims it
  });

  it("a duplicate carries the existing id; the relay's refusals come back in plain codes", async () => {
    const yap = (status: number, govde: unknown) => ictihatAktarici(async () => cevap(status, govde));
    expect(await yap(409, { kod: "zaten_var", id: "ofis:3", arsivde: true }).kararEkle({ metin: "x" })).toEqual({ ok: false, kod: "karar_zaten_var", p: { id: "ofis:3", arsivde: "1" } });
    expect(await yap(400, { kod: "kunye_eksik" }).kararEkle({ metin: "x" })).toEqual({ ok: false, kod: "karar_kunye_eksik" });
    expect(await yap(400, { kod: "esas_gecersiz" }).kararEkle({ metin: "x" })).toEqual({ ok: false, kod: "karar_no_gecersiz" });
    expect(await yap(422, { kod: "okunamadi" }).kararOnizle({ dosyaId: "abcdefghij" })).toEqual({ ok: false, kod: "belge_metinsiz" });
    expect(await yap(403, { kod: "yonetici_degil" }).arsivle("ofis:1")).toEqual({ ok: false, kod: "yonetici_degil" });
    expect(await yap(403, { kod: "yonetici_degil" }).guncelle("yargitay")).toEqual({ ok: false, kod: "yonetici_degil" });
  });

  it("19-F1-01: an empty answer body (null) gives an empty list, never a crash", async () => {
    const p = ictihatAktarici(async () => ({ status: 200, json: async () => null }));
    expect(await p.durum()).toEqual({ ok: true, deger: [] });
    expect(await p.kaynaklar()).toEqual({ ok: true, deger: [] });
  });

  it("withdraws and updates through their own routes, and reads the source list", async () => {
    const adresler: string[] = [];
    const p = ictihatAktarici(async (url) => {
      adresler.push(url);
      return cevap(200, url.endsWith("/kaynaklar") ? { kaynaklar: [{ kaynak: "ofis", ad: "Ofis kararları", hazir: true, karar: 2, son_karar: "2026-11-20", son_kontrol: null, hata: "", guncellenebilir: false, guncelleniyor: false }] } : {});
    });
    expect(await p.arsivle("ofis:1")).toEqual({ ok: true, deger: undefined });
    expect(await p.guncelle("yargitay")).toEqual({ ok: true, deger: undefined });
    const k = await p.kaynaklar();
    expect(k.ok && k.deger[0]?.karar).toBe(2);
    expect(adresler).toEqual(["/aktarici/ictihat/karar/ofis%3A1/arsivle", "/aktarici/ictihat/guncelle?kaynak=yargitay", "/aktarici/ictihat/kaynaklar"]);
  });

  it("straight to the service on this device the service is told it is this device", async () => {
    let govde: { kim?: string } = {};
    const p = ictihatRest({ adres: "http://x", anahtar: "k" }, async (_u, init) => {
      govde = JSON.parse(init.body ?? "{}");
      return cevap(200, { id: "ofis:1" });
    });
    await p.kararEkle({ metin: "x" });
    expect(govde.kim).toBe("bu cihaz");
  });
});

describe("the fake's own source", () => {
  it("a decision added is found, a duplicate refused, an archived one hidden and the record kept", async () => {
    const f = ictihatSahte();
    const g = { metin: "Yargıtay 3. Hukuk Dairesi 2022/5678 E., 2023/910 K. kira alacağı" };
    expect(await f.kararEkle(g)).toEqual({ ok: true, deger: { id: "ofis:1" } });
    expect(await f.kararEkle(g)).toMatchObject({ ok: false, kod: "karar_zaten_var", p: { id: "ofis:1" } });
    const r = await f.ara({ q: "alacağı" });
    expect(r.ok && r.deger.map((x) => x.kaynak)).toEqual(["ofis"]);
    await f.arsivle("ofis:1");
    expect(await f.ara({ q: "alacağı" })).toEqual({ ok: true, deger: [] });
    expect((await f.karar("ofis:1")).ok).toBe(true);
  });
});
