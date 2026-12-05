import { describe, expect, it } from "vitest";
import { istekKur } from "./istekKur";

const karar = { izinli: true, motorIs: "cevap", kip: "duz", hedef: "konusma", soru: "Süreyi değerlendir", klasordenOner: false, zincir: false, tekAtim: false, disMetin: false, imlec: false } as const;

describe("istekKur", () => {
  it("names the job and the question, never a depth", () => {
    const i = istekKur({ karar, soru: karar.soru, adlariGizle: false, mesajlar: [], baglam: undefined, belgeler: [], dosyaNo: undefined, sablon: null, kaynaklar: [] });
    expect(i).toMatchObject({ is: "cevap", soru: "Süreyi değerlendir" });
    expect(Object.keys(i).filter((k) => /efor/i.test(k))).toEqual([]);
  });
});
