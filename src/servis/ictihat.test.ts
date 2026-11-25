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
