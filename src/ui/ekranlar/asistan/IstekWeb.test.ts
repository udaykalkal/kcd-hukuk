import { describe, expect, it } from "vitest";
import type { TurKarari } from "../../../alan/asistan/sorgular";
import { istekKur } from "./istekKur";

type Izinli = Extract<TurKarari, { izinli: true }>;
const karar = (motorIs: string) => ({ izinli: true, motorIs, kip: "sohbet", hedef: "sohbet", efor: "high", soru: "x", klasordenOner: false, zincir: false } as unknown as Izinli);
const temel = (motorIs: string, ek: object = {}) => ({ karar: karar(motorIs), soru: "Bugün geçerli asgari ücret nedir", yazTuru: "", adlariGizle: false, mesajlar: [], baglam: undefined, belgeler: [], dosyaNo: undefined, sablon: null, kaynaklar: [], bugun: "2026-12-03", webde: true, ...ek });

describe("2.22.1: a request asks for web search only when it is a plain question of a free conversation", () => {
  it("2.22.3: with the “Web’de ara” switch off nothing is asked for", () => {
    expect(istekKur(temel("cevap", { webde: false })).web).toBeUndefined();
  });
  it("a plain question with nothing attached asks for it", () => {
    expect(istekKur(temel("cevap")).web).toBe(true);
  });
  it("a file, a ticked document, an added source, an open paper, a template, a conversation already tied to a file, or any other job never does", () => {
    const baglam = { ad: "Taslak", metin: "m", paragraflar: [], hedef: { belge: "t1", surum: 1, secim: { tur: "imlec" } } } as never;
    const durumlar: object[] = [
      { dosyaNo: "D-0001" },
      { belgeler: [{ id: "b1", ad: "Rapor.pdf" }] },
      { kaynaklar: [{ ad: "Karar", metin: "m" }] },
      { baglam },
      { sablon: { id: "s1", ad: "Şablon.docx" } },
      { dosyaBagli: true },
    ];
    for (const d of durumlar) expect(istekKur(temel("cevap", d)).web, JSON.stringify(Object.keys(d))).toBeUndefined();
    for (const is of ["yaz", "ozet", "rapor", "duzenle", "eksik", "arastir", "eposta", "takvim", "gozden"]) expect(istekKur(temel(is)).web, is).toBeUndefined();
  });
});
