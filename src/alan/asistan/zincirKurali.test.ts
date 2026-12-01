import { describe, expect, it } from "vitest";
import { acikDunyaBelgesiMi, ZINCIR_KAYNAK_ESIGI, zincirGerekliMi } from "./zincirKurali";

describe("acikDunyaBelgesiMi: a paper the program has no skeleton for (E25, E26)", () => {
  it("recognises the unusual papers, with or without Turkish letters and suffixes", () => {
    for (const soru of [
      "Karşı taraf vekiline sulh teklifi mektubu hazırla",
      "Müteselsil kefalet protokolü yaz",
      "İşçi için ibraname taslağı hazırla",
      "ıslah dilekçesi yaz",
      "Gizlilik sözleşmesi hazırla",
      "tehiri icra talebi yaz",
      "TBK 35/A kapsamında ihtarname",
      "Hisse devir sözleşmesi",
      "feragat beyanı",
      "ihtiyati haciz talebi",
    ]) expect(acikDunyaBelgesiMi(soru), soru).toBe(true);
  });
  it("an ordinary petition or question is not one", () => {
    for (const soru of ["Cevap dilekçesi yaz", "Zamanaşımı itirazı içeren bir cevap yaz", "Kira tespiti davası dilekçesi", "Dava dilekçesi hazırla"]) expect(acikDunyaBelgesiMi(soru), soru).toBe(false);
  });
});

describe("zincirGerekliMi: the two-step drafting rule (02-ASISTAN.md section 5, rule 7)", () => {
  const taban = { is: "dilekce" as const, sablon: false, belgeSayisi: 0, kaynakKarakter: 0, soru: "Cevap dilekçesi yaz" };
  it("only a petition without a template, and only for two or more documents, a long source or an unusual paper", () => {
    expect(zincirGerekliMi({ ...taban, belgeSayisi: 2 })).toBe(true);
    expect(zincirGerekliMi({ ...taban, belgeSayisi: 1 })).toBe(false);
    expect(zincirGerekliMi({ ...taban, belgeSayisi: 1, kaynakKarakter: ZINCIR_KAYNAK_ESIGI })).toBe(false);
    expect(zincirGerekliMi({ ...taban, belgeSayisi: 1, kaynakKarakter: ZINCIR_KAYNAK_ESIGI + 1 })).toBe(true);
    expect(zincirGerekliMi({ ...taban, soru: "Sulh teklifi mektubu hazırla" })).toBe(true);
    expect(zincirGerekliMi(taban)).toBe(false);
  });
  it("never with a template, never for another job", () => {
    expect(zincirGerekliMi({ ...taban, sablon: true, belgeSayisi: 5 })).toBe(false);
    for (const is of ["sor", "ozetle", "karsilastir", "takvim", "eksik", "arastir", "gozden", "emsal", "eposta", "rapor", "duzenle"] as const) {
      expect(zincirGerekliMi({ ...taban, is, belgeSayisi: 5, kaynakKarakter: 90_000, soru: "Sulh teklifi" }), is).toBe(false);
    }
  });
});
