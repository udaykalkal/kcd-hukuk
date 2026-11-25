import { describe, expect, it } from "vitest";
import type { Taraf } from "../../../alan/muvekkil/sorgular";
import { alanFarklari, buroFarkli, doldurulacak, ek, kayitSayisi, ozetCumlesi, varsayilanKalan } from "./birlestirMetin";

const taraf = (no: string, ek2: Partial<Taraf> & { dosya?: number; tahsilat?: number } = {}): Taraf => {
  const { dosya = 0, tahsilat = 0, ...r } = ek2;
  return { no, ad: `Ad ${no}`, tur: "Tüzel kişi", buro: "KCD", durum: "Aktif", sorumlu: "AY", sonHareket: "", alanlar: {}, sayilar: { dosya, durusma: 0, tahsilat, masraf: 0, anlasma: 0, diger: 0, satir: dosya + tahsilat }, ...r };
};

describe("the default of 'Hangisi kalsın?'", () => {
  it("the one with more records stays", () => {
    expect(varsayilanKalan(taraf("M-0081", { dosya: 1 }), taraf("M-0249", { dosya: 12, tahsilat: 31 }))).toBe("M-0249");
    expect(varsayilanKalan(taraf("M-0249", { dosya: 12 }), taraf("M-0081", { dosya: 1 }))).toBe("M-0249");
  });
  it("a tie goes to the smaller number, whichever side it is on", () => {
    expect(varsayilanKalan(taraf("M-0249", { dosya: 2 }), taraf("M-0081", { tahsilat: 2 }))).toBe("M-0081");
    expect(varsayilanKalan(taraf("M-0081"), taraf("M-0249"))).toBe("M-0081");
  });
  it("a pasif record does not stay when the other is active", () => {
    expect(varsayilanKalan(taraf("M-0001", { dosya: 9, durum: "Pasif" }), taraf("M-0002", { dosya: 1 }))).toBe("M-0002");
  });
  it("counts every kind of record", () => {
    expect(kayitSayisi({ ...taraf("M-0001"), sayilar: { dosya: 1, durusma: 2, tahsilat: 3, masraf: 4, anlasma: 5, diger: 6, satir: 0 } })).toBe(21);
  });
});

describe("the summary sentence", () => {
  it("names what moves, with the Turkish endings of the numbers", () => {
    expect(ozetCumlesi(taraf("M-0081"), taraf("M-0249", { dosya: 12, tahsilat: 31 }))).toBe("M-0249'un 12 dosyası, 31 tahsilatı M-0081'e taşınacak; M-0249 silinmez, 'Birleştirildi' olarak kalır.");
    expect(ozetCumlesi(taraf("M-0249"), taraf("M-0100", { dosya: 1 }))).toBe("M-0100'ın 1 dosyası M-0249'a taşınacak; M-0100 silinmez, 'Birleştirildi' olarak kalır.");
  });
  it("says so when nothing moves", () => {
    expect(ozetCumlesi(taraf("M-0081"), taraf("M-0249"))).toBe("M-0249 üzerinde taşınacak kayıt yok; M-0249 silinmez, 'Birleştirildi' olarak kalır.");
  });
  it("the endings follow the last digit", () => {
    const g = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => ek(`M-000${d}`, "in"));
    expect(g.map((x) => x.split("'")[1])).toEqual(["ın", "in", "nin", "ün", "ün", "in", "nın", "nin", "in", "un"]);
    const e = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => ek(`M-000${d}`, "e"));
    expect(e.map((x) => x.split("'")[1])).toEqual(["a", "e", "ye", "e", "e", "e", "ya", "ye", "e", "a"]);
  });
});

describe("the fields", () => {
  const kalan = taraf("M-0081", { alanlar: { telefon: "0532 111", adres: "Kadıköy", drive: "klasorA" } });
  const giden = taraf("M-0249", { alanlar: { telefon: "0212 222", adres: "kadıköy ", eposta: "a@b.co", drive: "klasorB" } });
  it("lists the fields filled on both and different, a Drive folder as one that cannot be taken", () => {
    expect(alanFarklari(kalan, giden)).toEqual([
      { alan: "telefon", ad: "Telefon", kalan: "0532 111", giden: "0212 222", alinabilir: true },
      { alan: "drive", ad: "Drive klasörü", kalan: "klasorA", giden: "klasorB", alinabilir: false },
    ]);
  });
  it("lists what is filled in from the going record", () => {
    expect(doldurulacak(kalan, giden)).toEqual(["E-posta"]);
  });
  it("different büros are told apart, the order of a two-büro value does not matter", () => {
    expect(buroFarkli(taraf("M-1", { buro: "KCD" }), taraf("M-2", { buro: "AYH" }))).toBe(true);
    expect(buroFarkli(taraf("M-1", { buro: "KCD+AYH" }), taraf("M-2", { buro: "ayh+kcd" }))).toBe(false);
  });
});
