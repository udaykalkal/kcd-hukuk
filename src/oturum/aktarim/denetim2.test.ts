import { describe, expect, it } from "vitest";
import { TUR } from "../../sema/tur";
import { bul, kos, tablo } from "./sahteOfis.test";

/** Import follow-up after the first preview on the office copies: four checks were wrong, not the data. */

const MUV = tablo("muvekkil", "MÜVEKKİLLER", TUR.muvekkil, [{ "KCD NO": "M-0001", "AD / UNVAN": "Kurgu Ltd. Şti." }]);
const DOSYA = tablo("dosya", "DAVALAR", TUR.dava, [
  { "KCD NO": "D-0001", "MÜVEKKİL NO": "M-0001", DURUM: "Derdest" },
  { "KCD NO": "D-0050", "MÜVEKKİL": "Bilinmeyen Kişi", DURUM: "Derdest" },
]);
const TAHSILAT = tablo("gelir", "KCD Tahsilatlar", TUR.tahsilat, [
  { "KCD NO": "T-0001", "TARİH": "05.03.2025", "MÜVEKKİL NO": "M-0001", "NET (TL)": "1.000,00" },
  { "KCD NO": "T-0002", "TARİH": "22/072025", "MÜVEKKİL NO": "M-0001", "NET (TL)": "2.500,50" },
]);
const MASRAF = tablo("masraf:2025", "MASRAF DEFTERİ", TUR.masraf, [{ "KCD NO": "X-0001", "TARİH": "22/072025", "MÜVEKKİL NO": "M-0001", GİDER: "100,00" }]);
const DURUSMA = tablo("durusma", "DURUŞMALAR", TUR.durusma, [
  { "KCD NO": "E-0001", "TARİH": "20.12.2026", "DOSYA KCD NO": "D-0001" },
  { "KCD NO": "E-0002", "TARİH": "21.12.2026", "DOSYA KCD NO": "D-0050" },
  { "KCD NO": "E-0003", "TARİH": "22.12.2026" },
  { "KCD NO": "E-0004", "TARİH": "23.12.2026", "DOSYA KCD NO": "D-9999" },
]);
const NOTLAR = tablo("uygulama", "NOTLAR", TUR.not, [{ "KCD NO": "N-0001", "TARİH": "2026-11-24T22:06:00+03:00", "KİM": "AY", KAYIT: "M-0001", NOT: "bir not" }], { baslikSatiri: 2 });
const s = kos([MUV, DOSYA, TAHSILAT, MASRAF, DURUSMA, NOTLAR]);
const d = (ad: string) => s.rapor.denetimler.find((x) => x.ad === ad);

describe("1 · the table side reads dates as the import does", () => {
  it("a repaired date counts in its year on both sides: the sums agree", () => {
    expect(d("Tahsilat toplamı: tablo = kayıt = müvekkil özetleri")).toMatchObject({ gecti: true });
    expect(d("Masraf toplamı: tablo = kayıt = müvekkil özetleri")).toMatchObject({ gecti: true });
  });
  it("a second check uses no dates: the grand total per currency, table = records", () => {
    expect(d("Genel toplam: tablo = kayıt (TRY)")).toMatchObject({ gecti: true, tur: "engel" });
  });
  it("the rows whose date was repaired are listed with the typed date, the read date and the amount", () => {
    expect(s.rapor.tarihiOnarilan.satirlar).toEqual(expect.arrayContaining([
      { koleksiyon: "tahsilatlar", id: "T-0002", eski: "22/072025", yeni: "2025-07-22", tutar: { TRY: 250050 } },
      { koleksiyon: "masraflar", id: "X-0001", eski: "22/072025", yeni: "2025-07-22", tutar: { TRY: 10000 } },
    ]));
    expect(s.rapor.tarihiOnarilan.satirlar).toHaveLength(2);
    expect(s.rapor.tarihiOnarilan.toplam).toEqual({ TRY: 260050 });
  });
});

describe("2 and 3 · checks carry a kind; only an inconsistency blocks", () => {
  it("every check has `tur`; the eşleşmemiş dosya is information", () => {
    expect(s.rapor.denetimler.every((x) => x.tur === "engel" || x.tur === "bilgi")).toBe(true);
    expect(d("Eşleşmemiş dosya (müvekkili belli olmayan)")).toMatchObject({ tur: "bilgi", bulunan: 1 });
  });
  it("a hearing on an eşleşmemiş dosya is information and follows the dosya", () => {
    expect(d("Müvekkile bağlanamayan kayıt, dosyası eşleşmemiş: durusmalar")).toMatchObject({ tur: "bilgi", bulunan: 1 });
  });
  it("a record with no dosya and no name is information under \"Dosyasız kayıt\"", () => {
    expect(d("Dosyasız kayıt: durusmalar")).toMatchObject({ tur: "bilgi", bulunan: 1 });
    expect(d("Dosyasız kayıt: durusmalar")?.ayrinti).toContain("E-0003");
  });
  it("a dosya number that points to no dosya is a broken link and blocks", () => {
    expect(d("Kopuk dosya bağlantısı: durusmalar")).toMatchObject({ tur: "engel", gecti: false, bulunan: 1 });
    expect(d("Kopuk dosya bağlantısı: durusmalar")?.ayrinti).toContain("E-0004");
  });
  it("only `engel` checks that failed close the write", () => {
    const kapatan = s.rapor.denetimler.filter((x) => !x.gecti && x.tur === "engel").map((x) => x.ad);
    expect(kapatan).toEqual(["Kopuk dosya bağlantısı: durusmalar"]);
  });
});

describe("4 · an ISO moment with an offset in a date-and-hour field is read as Istanbul day and hour", () => {
  it("2026-11-24T22:06:00+03:00 becomes 2026-11-24T22:06", () => {
    const n = bul(s, "notlar", "N-0001");
    expect(JSON.stringify(n)).toContain("2026-11-24T22:06");
    expect(JSON.stringify(n)).not.toContain("+03:00");
  });
});
