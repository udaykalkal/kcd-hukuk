import { describe, expect, it } from "vitest";
import { TUR } from "../../sema/tur";
import { bul, kos, tablo } from "./sahteOfis.test";

/** "Tabloda yazan": the remark holds exactly the sheet's own words, in a fixed order; a tied record has none. */

const MUV = tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [{ "KCD NO": "M-0001", "AD / UNVAN": "Kurgu Ltd. Şti." }]);
const DOSYA = tablo("dosya", "DAVALAR", TUR.dava, [
  { "KCD NO": "D-0001", "MÜVEKKİL NO": "M-0001", DURUM: "Derdest" },
  { "KCD NO": "D-0050", "MÜVEKKİL": "Bilinmeyen   Kişi", "KARŞI TARAF": "Karşı A.Ş.", MAHKEME: "ist 3 asliye", "ESAS NO": "2026/41", "SORUMLU AVUKAT": "AY", DURUM: "Derdest" },
]);
const TAHSILAT = tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [
  { "KCD NO": "T-0001", "TARİH": "22/072025", "MÜVEKKİL": "  modavizyon ", "DOSYA NO": "bilinmiyor", "AÇIKLAMA": "", "NET (TL)": "1.000,00", SORUMLU: "AY" },
  { "KCD NO": "T-0002", "TARİH": "05.03.2025", "MÜVEKKİL NO": "M-0001", "NET (TL)": "5,00" },
]);
const MASRAF = tablo("masraf:2025", "MASRAF DEFTERİ", TUR.masraf, [{ "KCD NO": "X-0001", "TARİH": "01.03.2025", "MÜVEKKİL": "Modavizyon", NEVİ: "Harç", "AÇIKLAMA": "", GİDER: "100,00", "ÖDEYEN": "Büro" }]);
const ANLASMA = tablo("gelir", "KCD Anlaşmalar", TUR.anlasma, [{ "KCD NO": "A-0001", "MÜVEKKİL": "Modavizyon", "DOSYA NO": "yok", "TÜR": "Dosya ücreti", "AÇIKLAMA": "", TUTAR: "20.000,00", "PARA BİRİMİ": "TL", "SÖZLEŞME TARİHİ": "31/09/2024", SORUMLU: "AY" }]);
const DURUSMA = tablo("durusma", "DURUŞMALAR", TUR.durusma, [{ "KCD NO": "E-0001", "TARİH": "21.12.2026", "DOSYA KCD NO": "D-0050", DAVACI: "Hamit Usta", DAVALI: "", MAHKEME: "İst. 3. Asliye", "ESAS NO": "2026/41" }]);
const BELGE = tablo("uygulama", "BELGE KAYITLARI", TUR.belge, [{ "KCD NO": "B-0001", AD: "Vekaletname", "TÜR": "Vekalet", KİM: "AY" }]);
const s = kos([MUV, DOSYA, TAHSILAT, MASRAF, ANLASMA, DURUSMA, BELGE]);
const not = (kol: string, id: string) => (bul(s, kol, id) as { eslesmeNotu?: string; kaynak?: { satir: number } } | undefined);

describe("eslesmeNotu: the sheet's own words in a fixed order", () => {
  it("tahsilat: typed name, typed dosya text, no açıklama, a date kept as typed, amount, who, source", () => {
    const r = not("tahsilatlar", "T-0001");
    expect(r?.eslesmeNotu).toBe(`Müvekkil: modavizyon · Dosya: bilinmiyor · Tarih: 22/072025 · Tutar: 1.000,00 TL · Tahsil eden: AY · Kaynak: KCD Tahsilatlar satır ${r?.kaynak?.satir}`);
  });
  it("masraf: nevi, gider with its kind, ödeyen", () => {
    const r = not("masraflar", "X-0001");
    expect(r?.eslesmeNotu).toBe(`Müvekkil: Modavizyon · Nevi: Harç · Tarih: 01.03.2025 · Tutar: 100,00 TL (gider) · Ödeyen: Büro · Kaynak: MASRAF DEFTERİ satır ${r?.kaynak?.satir}`);
  });
  it("anlaşma: tür, an impossible date as typed, amount with currency", () => {
    const r = not("anlasmalar", "A-0001");
    expect(r?.eslesmeNotu).toBe(`Müvekkil: Modavizyon · Dosya: yok · Tür: Dosya ücreti · Tarih: 31/09/2024 · Tutar: 20.000,00 TL · Tahsil eden: AY · Kaynak: KCD Anlaşmalar satır ${r?.kaynak?.satir}`);
  });
  it("dosya: typed name with its spaces as typed, karşı taraf, court, esas, sorumlu", () => {
    const r = not("dosyalar", "D-0050");
    expect(r?.eslesmeNotu).toBe(`Müvekkil: Bilinmeyen   Kişi · Karşı taraf: Karşı A.Ş. · Mahkeme: ist 3 asliye · Esas: 2026/41 · Sorumlu: AY · Kaynak: DAVALAR satır ${r?.kaynak?.satir}`);
  });
  it("duruşma on an eşleşmemiş dosya: court, esas, davacı (no davalı), date, the typed dosya cell", () => {
    const r = not("durusmalar", "E-0001");
    expect(r?.eslesmeNotu).toBe(`Mahkeme: İst. 3. Asliye · Esas: 2026/41 · Davacı: Hamit Usta · Tarih ve saat: 21.12.2026 · Dosya: D-0050 · Kaynak: DURUŞMALAR satır ${r?.kaynak?.satir}`);
  });
  it("belge kaydı with no dosya: title, who, source", () => {
    const r = not("belgeKayitlari", "B-0001");
    expect(r?.eslesmeNotu).toBe(`Metin: Vekaletname · Kim: AY · Kaynak: BELGE KAYITLARI satır ${r?.kaynak?.satir}`);
  });
  it("a tied record has no remark", () => {
    expect(not("tahsilatlar", "T-0002")?.eslesmeNotu).toBeUndefined();
    expect(not("dosyalar", "D-0001")?.eslesmeNotu).toBeUndefined();
  });
  it("the report carries the first three remarks of a group and the lists carry the remark per row", () => {
    const g = s.rapor.eslesmemis.tahsilatlar?.gruplar.find((x) => x.etiket.toLowerCase() === "modavizyon");
    expect(g?.notlar).toHaveLength(1);
    expect(g?.notlar[0]).toContain("Müvekkil: modavizyon");
    expect(s.rapor.baglanamayanlar.find((x) => x.id === "B-0001")?.not).toContain("Metin: Vekaletname");
  });
});
