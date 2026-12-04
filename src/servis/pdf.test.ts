import { describe, expect, it } from "vitest";
import type { Paragraf } from "../alan/belge/rol";
import { belgeAktarici } from "../google/aktarici";
import type { Getir } from "../google/oauth";
import { pdfSatirlari } from "./disaAktar";
import { pdfMetni } from "./uyapOku";

// the server's own writer, so what the page asks for and what the office makes cannot drift apart
const AKTARICI = "../../hizmet/aktarici/pdfYap.mjs";
interface Yazici { pdfYap(s: unknown): Uint8Array; pdfSatirlariOku(x: unknown): unknown[] | null }
const yazici = async (): Promise<Yazici> => (await import(/* @vite-ignore */ AKTARICI)) as Yazici;

const PAR: Paragraf[] = [
  { metin: "ÖRNEK MAHKEMESİNE", rol: "baslik" },
  { metin: "DAVACI: Kurgu Ltd.", rol: "taraf" },
  { metin: "AÇIKLAMALAR", rol: "bolum" },
  { metin: "Birinci olgu şudur.", rol: "madde", liste: "numara" },
  { metin: "İkinci olgu şudur.", rol: "madde", liste: "numara" },
  { metin: "", rol: "bos" },
  { metin: "Davacı vekili", rol: "imza", parcalar: [{ metin: "Davacı ", k: true }, { metin: "vekili", a: true }] },
];

describe("2.26: the PDF of a paper", () => {
  it("is asked for line by line, in the same looks as the Word file, with the letterhead on top", () => {
    const s = pdfSatirlari(PAR, { tamAd: "Deneme Hukuk" });
    expect(s[0]).toEqual({ parcalar: [{ metin: "Deneme Hukuk" }], hiza: "center", kalin: true, sol: 0, asili: 0, once: 0, sonra: 12, birlikte: true });
    expect(s.map((x) => x.parcalar.map((p) => p.metin).join(""))).toEqual(["Deneme Hukuk", ...PAR.map((p) => p.metin)]);
    expect(s[4]).toMatchObject({ no: "1.", sol: 1, asili: 0.6 });
    expect(s[7]!.parcalar).toEqual([{ metin: "Davacı ", k: true }, { metin: "vekili", a: true }]);
  });

  it("the server takes exactly what the page sends, and the program reads its own PDF back", async () => {
    const y = await yazici();
    const satirlar = pdfSatirlari(PAR);
    const kabul = y.pdfSatirlariOku(JSON.parse(JSON.stringify(satirlar)));
    expect(kabul).toHaveLength(PAR.length);
    expect(await pdfMetni(new Uint8Array(y.pdfYap(kabul)))).toBe("ÖRNEK MAHKEMESİNE\nDAVACI: Kurgu Ltd.\nAÇIKLAMALAR\n1. Birinci olgu şudur.\n2. İkinci olgu şudur.\nDavacı vekili");
  });

  it("a paper of several pages is read back whole, without the page numbers", async () => {
    const y = await yazici();
    const par: Paragraf[] = Array.from({ length: 120 }, (_, i) => ({ metin: `Satır ${i} burada.`, rol: "govde" }));
    const metin = await pdfMetni(new Uint8Array(y.pdfYap(y.pdfSatirlariOku(pdfSatirlari(par)))));
    expect(metin.split("\n").filter(Boolean)).toEqual(par.map((p) => p.metin));
  });

  it("the page's request answers with the file, or with why not", async () => {
    const istekler: { url: string; govde: string }[] = [];
    let durum = 200;
    const getir: Getir = async (url, init) => {
      istekler.push({ url, govde: init.body ?? "" });
      return { status: durum, json: async () => ({ kod: "pdf_harf", harfler: "张" }), arrayBuffer: async () => new TextEncoder().encode("%PDF").buffer as ArrayBuffer };
    };
    const kaynak = belgeAktarici(getir);
    const r = await kaynak.pdf!(pdfSatirlari(PAR));
    expect(r.ok && new TextDecoder().decode(r.deger)).toBe("%PDF");
    expect(istekler[0]!.url).toBe("/aktarici/belge/pdf");
    expect((JSON.parse(istekler[0]!.govde) as { satirlar: unknown[] }).satirlar).toHaveLength(PAR.length);
    durum = 422;
    expect(await kaynak.pdf!([])).toMatchObject({ ok: false, kod: "pdf_harf", p: { harfler: "张" } });
    durum = 500;
    expect(await kaynak.pdf!([])).toMatchObject({ ok: false, kod: "pdf_yapilamadi" });
    durum = 401;
    expect(await kaynak.pdf!([])).toMatchObject({ ok: false, kod: "giris_yok" });
  });
});
