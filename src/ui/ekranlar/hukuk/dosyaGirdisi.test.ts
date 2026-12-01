import { describe, expect, it } from "vitest";
import { dosyaDegerleri } from "./dosyaGirdisi";

const ALANLAR = [
  { ad: "ana", etiket: "Asıl alacak", tur: "para" },
  { ad: "takip", etiket: "Takip günü", tur: "tarih" },
  { ad: "hesap", etiket: "Hesap günü", tur: "tarih" },
  { ad: "deger", etiket: "Dava ya da hüküm değeri", tur: "para" },
];

describe("dosyaDegerleri: what the file already knows, for a calculator opened from it", () => {
  it("an enforcement file gives its takip date and its claim, each with the source 'Dosya D-0007 · …'", () => {
    const r = dosyaDegerleri(ALANLAR, { kayit: "İ-0007", tur: "icra", satir: { acilis: "12.11.2026", alacak: "120.000,00 TL" } });
    expect(r).toEqual([
      { ad: "ana", deger: "120.000,00", kaynak: "Dosya İ-0007 · Alacak tutarı" },
      { ad: "takip", deger: "2026-11-12", kaynak: "Dosya İ-0007 · Takip tarihi" },
    ]);
  });

  it("a lawsuit gives its value only to the field that asks for it; today's date and the like are never taken from the file", () => {
    const r = dosyaDegerleri(ALANLAR, { kayit: "D-0001", tur: "dava", satir: { acilis: "01.03.2026", davaDegeri: "150.000,00" } });
    expect(r).toEqual([{ ad: "deger", deger: "150.000,00", kaynak: "Dosya D-0001 · Dava değeri" }]);
  });

  it("an empty or unreadable cell gives nothing (never a guess)", () => {
    expect(dosyaDegerleri(ALANLAR, { kayit: "İ-0007", tur: "icra", satir: { acilis: "", alacak: "belli değil" } })).toEqual([]);
    expect(dosyaDegerleri(ALANLAR, null)).toEqual([]);
  });
});
