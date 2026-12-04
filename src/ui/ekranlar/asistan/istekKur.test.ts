import { describe, expect, it } from "vitest";
import { istekKur } from "./istekKur";

const karar = { izinli: true, motorIs: "cevap", kip: "duz", hedef: "konusma", efor: "high", soru: "Süreyi değerlendir", klasordenOner: false, zincir: false, tekAtim: false, disMetin: false, imlec: false } as const;

describe("istekKur", () => {
  it("hands the turn's own effort on as a hint, never as a chosen effort", () => {
    const i = istekKur({ karar, soru: karar.soru, adlariGizle: false, mesajlar: [], baglam: undefined, belgeler: [], dosyaNo: undefined, sablon: null, kaynaklar: [] });
    expect(i.eforOnerisi).toBe("high");
    expect("efor" in i).toBe(false);
  });
});
