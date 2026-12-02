import { describe, expect, it } from "vitest";
import type { TurKarari } from "../../../alan/asistan/sorgular";
import { istekKur } from "./istekKur";
import { asistanNotlari, duzNotMu } from "./notFiltre";

type Izinli = Extract<TurKarari, { izinli: true }>;
const karar = { izinli: true, motorIs: "cevap", kip: "duz", hedef: "konusma", efor: "medium", soru: "x", klasordenOner: false, zincir: false } as unknown as Izinli;
const temel = { karar, soru: "Özetle", yazTuru: "", adlariGizle: false, mesajlar: [], baglam: undefined, belgeler: [], dosyaNo: "D-0007", sablon: null, kaynaklar: [] };

const NOTLAR = [
  { metin: "Müvekkille görüşüldü; belgeler yarın gelecek.", tur: "" },
  { metin: "Hesap kaydı: kıdem tazminatı", tur: 'hesap|{"donem":"2026-1"}' },
  { metin: "Borçlu ödemesi · 05.11.2026 · 12.500,00 TL", tur: 'borclu-odeme|{"gun":"2026-11-05","tutar":1250000,"evre":"once","yer":"icra"}' },
  { metin: "Tebligat çıktı.", tur: "not" },
];

describe("20-UA-04 typed note rows are not plain notes", () => {
  it("a debtor's payment and a saved calculation never reach the request's notes; an ordinary note does", () => {
    const i = istekKur({ ...temel, notlar: NOTLAR });
    expect(i.notlar).toEqual(["Müvekkille görüşüldü; belgeler yarın gelecek.", "Tebligat çıktı."]);
    expect(JSON.stringify(i)).not.toContain("12.500");
    expect(JSON.stringify(i)).not.toContain("kıdem");
  });

  it("with no notes handed over the request carries none (the engine reads the file's own note field, as before)", () => {
    expect(istekKur(temel).notlar).toBeUndefined();
  });

  it("the plain-note test", () => {
    expect(NOTLAR.map(duzNotMu)).toEqual([true, false, false, true]);
    expect(asistanNotlari([])).toEqual([]);
  });
});
