import { describe, expect, it } from "vitest";
import { TUR } from "../../sema/tur";
import { bul, kos, tablo } from "./sahteOfis.test";

/** The import of the examples of docs/VERITABANI.md §8.2c. */

const dava = (satirlar: Record<string, string>[]) => kos([tablo("dosya", "DAVALAR", TUR.dava, satirlar)]);

describe("§8.2c in the import · esas", () => {
  const s = dava([
    { "KCD NO": "D-0001", "ESAS NO": "2023/23587 Sor No" },
    { "KCD NO": "D-0002", "ESAS NO": "2013/26205 Eski 2025/18866 ESAS" },
    { "KCD NO": "D-0003", "ESAS NO": "3015/250151001988" },
    { "KCD NO": "D-0004", "ESAS NO": "2026/41 D.İş" },
    { "KCD NO": "D-0005", "ESAS NO": "2025/14 İflas" },
  ]);
  it("the number is the esas and the word is its kind", () => {
    expect(bul(s, "dosyalar", "D-0001")).toMatchObject({ esas: "2023/23587", esasTuru: "Soruşturma" });
    expect(bul(s, "dosyalar", "D-0004")).toMatchObject({ esas: "2026/41", esasTuru: "Değişik iş" });
    expect(bul(s, "dosyalar", "D-0005")).toMatchObject({ esas: "2025/14", esasTuru: "İflas" });
  });
  it("the former esas has its own field", () => {
    expect(bul(s, "dosyalar", "D-0002")).toMatchObject({ esas: "2025/18866", eskiEsas: "2013/26205" });
  });
  it("what is not a court esas is kept as typed in esasMetni, the esas empty", () => {
    const d = bul(s, "dosyalar", "D-0003");
    expect(d?.esas).toBeUndefined();
    expect(d?.esasMetni).toBe("3015/250151001988");
  });
  it("nothing is asked", () => {
    expect(s.rapor.koleksiyonlar.dosyalar?.sorular.map((q) => q.tur)).toEqual(["Esas numarası olmayan yazı"]);
  });
});

describe("§8.2c in the import · dates", () => {
  const s = kos([
    tablo("durusma", "DURUŞMALAR", TUR.durusma, [
      { "KCD NO": "E-0001", "TARİH": "15.11.2026 10:55" },
      { "KCD NO": "E-0002", "TARİH": "2026-11-24T22:06:00+03:00" },
      { "KCD NO": "E-0003", "TARİH": "22/072025", SAAT: "09:00" },
      { "KCD NO": "E-0004", "TARİH": "13/20/2025" },
      { "KCD NO": "E-0005", "TARİH": "31/09/2024" },
    ]),
  ]);
  it("a day with an hour gives the day, and the hour to the hour field when it is empty", () => {
    expect(bul(s, "durusmalar", "E-0001")).toMatchObject({ tarih: "2026-11-15", saat: "10:55" });
  });
  it("an ISO moment with an offset is read in Istanbul time", () => {
    expect(bul(s, "durusmalar", "E-0002")).toMatchObject({ tarih: "2026-11-24", saat: "22:06" });
  });
  it("one separator missing is read, and a filled hour is not overwritten", () => {
    expect(bul(s, "durusmalar", "E-0003")).toMatchObject({ tarih: "2025-07-22", saat: "09:00" });
  });
  it("no such day: the date empty, the text in <alan>Metni, counted", () => {
    expect(bul(s, "durusmalar", "E-0004")?.tarih).toBeUndefined();
    expect(bul(s, "durusmalar", "E-0004")?.tarihMetni).toBe("13/20/2025");
    expect(bul(s, "durusmalar", "E-0005")?.tarihMetni).toBe("31/09/2024");
    expect(s.rapor.koleksiyonlar.durusmalar?.sorular.filter((q) => q.tur === "Var olmayan gün")).toHaveLength(2);
    expect(s.rapor.koleksiyonlar.durusmalar?.sorular.some((q) => q.soru !== q.tur)).toBe(false);
  });
});

describe("§8.2c in the import · müvekkil, phones, people, names", () => {
  const s = kos(
    [
      tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [
        { "KCD NO": "M-0001", "AD / UNVAN": "TASARRUF MEVDUATI SİGORTA FONU", DURUM: "aday", TELEFON: "+1 (310) 710-8662" },
        { "KCD NO": "M-0002", "AD / UNVAN": "Ali Veli", TELEFON: "0532 123 45 67 / 0212 555 11 22", "SORUMLU AVUKAT": "MÖ" },
      ]),
      tablo("dosya", "DAVALAR", TUR.dava, [{ "KCD NO": "D-0001", "KARŞI TARAF": "BFM Metal - Furkan Dügen ve diğerleri", "SORUMLU AVUKAT": "ALİ YÜCEAKTAŞ", "MÜVEKKİL NO": "M-0001" }]),
    ],
    { ekip: [{ kisa: "AD", ad: "Asena Doğan", aktif: true }] },
  );
  it("Aday is a state, Turkish capitals follow the name's Turkish letters", () => {
    expect(bul(s, "muvekkiller", "M-0001")).toMatchObject({ durum: "Aday", ad: "Tasarruf Mevduatı Sigorta Fonu" });
    expect(bul(s, "muvekkiller", "M-0001")?.ham).toBeUndefined();
  });
  it("a number abroad is kept in international form, two numbers are first and second", () => {
    expect(bul(s, "muvekkiller", "M-0001")?.telefon).toBe("+1 310 710 8662");
    expect(bul(s, "muvekkiller", "M-0002")).toMatchObject({ telefon: "+90 532 123 45 67", telefon2: "+90 212 555 11 22" });
  });
  it("people not in the team: the assignment empty, the text in <alan>Adi", () => {
    expect(bul(s, "muvekkiller", "M-0002")).toMatchObject({ sorumluAdi: "MÖ" });
    expect(bul(s, "muvekkiller", "M-0002")?.sorumlu).toBeUndefined();
    expect(bul(s, "dosyalar", "D-0001")).toMatchObject({ sorumluAdi: "ALİ YÜCEAKTAŞ" });
  });
  it("parties are a list beside the cell form, ve diğerleri a flag", () => {
    expect(bul(s, "dosyalar", "D-0001")).toMatchObject({ karsi: "BFM Metal; Furkan Dügen", karsiListesi: ["BFM Metal", "Furkan Dügen"], veDigerleri: true });
  });
  it("the report holds corrections, kept-as-typed values by kind and no question", () => {
    expect(s.rapor.koleksiyonlar.dosyalar?.sorular.map((q) => q.tur)).toEqual(["Ekipte olmayan kişi"]);
    expect(s.rapor.koleksiyonlar.muvekkiller?.sorular.map((q) => q.tur)).toEqual(["Ekipte olmayan kişi"]);
  });
});
