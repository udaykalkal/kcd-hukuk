import { describe, expect, it } from "vitest";
import { sor } from "./claude";
import { modelAktarici } from "./aktarici";
import { temizYap } from "../cekirdek/temiz";
import type { Getir } from "./oauth";

const yanit = (status: number, govde: unknown) => ({ status, json: async () => govde });
const KAYNAKLAR = [{ baslik: "Resmî Gazete ilanı", adres: "https://www.resmigazete.gov.tr/ilan", alan: "resmigazete.gov.tr" }];

describe("2.22.1: web search on the request to the relay", () => {
  it("`web` goes to the relay only when the caller asked for it; the body is today's otherwise", async () => {
    const govdeler: string[] = [];
    const getir: Getir = async (_u, init) => (govdeler.push(init.body ?? ""), yanit(200, { text: "Yanıt" }));
    await sor(temizYap("Soru"), { modelTier: "default", web: true }, modelAktarici(getir), undefined, "cevap");
    await sor(temizYap("Soru"), { modelTier: "default" }, modelAktarici(getir), undefined, "cevap");
    expect(JSON.parse(govdeler[0] ?? "{}")).toEqual({ istem: "Soru", is: "cevap", web: true });
    expect(govdeler[1]).toBe('{"istem":"Soru","is":"cevap"}');
  });

  it("the sources of a plain answer and of a streamed one come back with the answer", async () => {
    const getir: Getir = async () => yanit(200, { text: "Yanıt", model: "m-1", web: { arandi: true, kaynaklar: KAYNAKLAR } });
    expect(await sor(temizYap("Soru"), { modelTier: "default", web: true }, modelAktarici(getir), undefined, "cevap")).toEqual({ ok: true, deger: { metin: "Yanıt", model: "m-1", web: { arandi: true, kaynaklar: KAYNAKLAR } } });
    const akis: Getir = async () => ({ status: 200, json: async () => ({}), body: new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new TextEncoder().encode(`{"p":"Ya"}\n{"bitti":true,"model":"m-2","web":${JSON.stringify({ arandi: true, kaynaklar: KAYNAKLAR })}}\n`)); c.close(); } }) });
    expect(await sor(temizYap("Soru"), { modelTier: "default", web: true, akis: () => undefined }, modelAktarici(akis), undefined, "cevap")).toEqual({ ok: true, deger: { metin: "Ya", model: "m-2", web: { arandi: true, kaynaklar: KAYNAKLAR } } });
  });

  it("a provider with no search says so: `yok` comes back and is kept", async () => {
    const getir: Getir = async () => yanit(200, { text: "Yanıt", web: { arandi: false, yok: true, kaynaklar: [] } });
    expect(await sor(temizYap("Soru"), { modelTier: "default", web: true }, modelAktarici(getir), undefined, "cevap")).toMatchObject({ ok: true, deger: { web: { arandi: false, yok: true, kaynaklar: [] } } });
  });

  it("the name of the key that searched and the 'no key can search' flag are kept", async () => {
    const getir: Getir = async () => yanit(200, { text: "Yanıt", model: "m", web: { arandi: true, anahtarAdi: "Claude", kaynaklar: KAYNAKLAR } });
    expect(await sor(temizYap("Soru"), { modelTier: "default", web: true }, modelAktarici(getir), undefined, "cevap")).toMatchObject({ ok: true, deger: { web: { arandi: true, anahtarAdi: "Claude" } } });
    const yok: Getir = async () => yanit(200, { text: "Yanıt", web: { arandi: false, yok: true, aramaYok: true, kaynaklar: [] } });
    expect(await sor(temizYap("Soru"), { modelTier: "default", web: true }, modelAktarici(yok), undefined, "cevap")).toMatchObject({ ok: true, deger: { web: { yok: true, aramaYok: true } } });
  });

  it("a malformed `web` of the relay is dropped, never shown (only http(s) links, a title and a domain each)", async () => {
    const kotu = { arandi: true, kaynaklar: [{ baslik: "x", adres: "javascript:alert(1)", alan: "a.com" }, { baslik: 5 }, "metin", ...KAYNAKLAR] };
    const getir: Getir = async () => yanit(200, { text: "Yanıt", web: kotu });
    expect(await sor(temizYap("Soru"), { modelTier: "default", web: true }, modelAktarici(getir), undefined, "cevap")).toEqual({ ok: true, deger: { metin: "Yanıt", model: "claude", web: { arandi: true, kaynaklar: KAYNAKLAR } } });
  });
});
