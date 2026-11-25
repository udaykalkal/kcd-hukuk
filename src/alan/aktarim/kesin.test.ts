import { describe, expect, it } from "vitest";
import { ciftBaglantisi, kesinBaglamKur, kesinEslesme, redAnahtari, type KesinMuvekkil } from "./kesin";

const m = (id: string, ad: string, digerAdlar: string[] = [], aktif = true): KesinMuvekkil => ({ id, ad, digerAdlar, aktif });
const MUV: KesinMuvekkil[] = [
  m("M-0001", "MEHMET CENGİZ YILMAZ"),
  m("M-0002", "Şahver Nergiz Göktay"),
  m("M-0003", "AHMED NAEL JAWDAT ASHHAB"),
  m("M-0092", "BORSAN CNC SANAYİ"),
  m("M-0095", "HAKSAN MAKİNA"),
  m("M-0100", "Darine Hamze"),
  m("M-0081", "APS Teknoloji Ltd. Şti."),
  m("M-0249", "APS Teknoloji A.Ş."),
  m("M-0301", "Modavizyon Ajans"),
  m("M-0302", "Modavizyon Matbaa"),
  m("M-0400", "Eskifirma Gıda", [], false),
  m("M-0501", "Kaya Gıda"),
  m("M-0502", "Ayşe Kaya"),
  m("M-0600", "Ali Veli"),
  m("M-0700", "Arabuluculuk Merkezi"),
  m("M-0800", "Orhan Kaya", ["Orhan Bey"]),
  m("M-0900", "Zorkaya Gıda"),
  m("M-0901", "Egeos Spa"),
];
const baglam = (red: string[] = []) => kesinBaglamKur(MUV, ciftBaglantisi(MUV), red);
const b = baglam();
const sonuc = (ad: string) => kesinEslesme(ad, b);

/** docs/VERITABANI.md §8.2d, the table of examples: the rows tied by the program, and the rows left to a person. */
describe("kesinEslesme · tied by the program", () => {
  it.each([
    ["Cengiz Yılmaz", "M-0001", "kesin_oneri"],
    ["Nergiz Göktay", "M-0002", "kesin_oneri"],
    ["Ahmed Ashhab", "M-0003", "kesin_oneri"],
    ["Borsan", "M-0092", "kesin_oneri"],
    ["BORSAN", "M-0092", "kesin_oneri"],
    ["Haksan", "M-0095", "kesin_oneri"],
    ["Darine", "M-0100", "kesin_oneri"],
    ["APS", "M-0081", "kesin_oneri"],
    ["Aps Teknoloji", "M-0081", "kesin_oneri"],
    ["Borsan CNC Sanayi A.Ş.", "M-0092", "ad"],
    ["Orhan Bey", "M-0800", "ad"],
  ])("%s → %s (%s)", (ad, no, yol) => {
    expect(sonuc(ad)).toMatchObject({ muvekkilNo: no, yol });
  });
  it("carries the reason", () => {
    expect(sonuc("APS")?.neden).toContain("en küçük numara");
    expect(sonuc("APS")?.neden).toContain("M-0249");
    expect(sonuc("Borsan")?.neden).not.toBe("");
  });
});

describe("kesinEslesme · left to a person", () => {
  it.each([
    ["Cengiz", "one word that is not the first word of the name"],
    ["Yılmaz", "one word that is not the first word"],
    ["Modavizyon", "two different candidates"],
    ["Kaya", "two different candidates, one first word and one last"],
    ["Mehmet Said Nutku", "no candidate"],
    ["Haksan; Zorkaya", "two parties"],
    ["Egeos Spa- Berrak Akkoç", "two parties"],
    ["Haksan / Zorkaya", "two parties"],
    ["Arabuluculuk", "generic word"],
    ["Danışmanlık", "generic word"],
    ["Diğer", "generic word"],
    ["Muhtelif", "generic word"],
    ["Ali Bey", "first name and a title"],
    ["Ali Hanım", "first name and a title"],
    ["Eskifirma", "the only candidate is not active"],
    ["Ali", "too short, not four letters"],
    ["Ali Yılmaz", "one word fits one client, the other fits none"],
    ["", "empty"],
  ])("%s: %s", (ad) => {
    expect(sonuc(ad)).toBeNull();
  });
  it("a pair a person rejected is never tied again, other names still are", () => {
    const r = baglam([redAnahtari("Borsan", "M-0092")]);
    expect(kesinEslesme("Borsan", r)).toBeNull();
    expect(kesinEslesme("BORSAN", r)).toBeNull();
    expect(kesinEslesme("Haksan", r)).toMatchObject({ muvekkilNo: "M-0095" });
    expect(kesinEslesme("Borsan CNC", r)).toMatchObject({ muvekkilNo: "M-0092" });
  });
  it("a record that was merged away (Birleştirildi) is no candidate, the live one is", () => {
    const l = [m("M-0010", "Tekin Gıda", [], false), m("M-0011", "Tekin Gıda Sanayi")];
    expect(kesinEslesme("Tekin", kesinBaglamKur(l, ciftBaglantisi(l)))).toMatchObject({ muvekkilNo: "M-0011" });
    const yalniz = [m("M-0010", "Tekin Gıda", [], false)];
    expect(kesinEslesme("Tekin", kesinBaglamKur(yalniz, ciftBaglantisi(yalniz)))).toBeNull();
  });
  it("a short exact name on two records (APS written twice, one of them pasif) goes to the active one; two active ones to the smaller number", () => {
    const l = [m("M-0081", "APS"), m("M-0249", "APS", [], false)];
    expect(kesinEslesme("APS", kesinBaglamKur(l, ciftBaglantisi(l)))).toMatchObject({ muvekkilNo: "M-0081", yol: "kesin_oneri" });
    const iki = [m("M-0249", "APS"), m("M-0081", "APS")];
    expect(kesinEslesme("APS", kesinBaglamKur(iki, ciftBaglantisi(iki)))).toMatchObject({ muvekkilNo: "M-0081" });
    expect(kesinEslesme("APS", kesinBaglamKur(iki, ciftBaglantisi(iki), [redAnahtari("APS", "M-0081")]))).toBeNull();
    const pasif = [m("M-0081", "APS", [], false), m("M-0249", "APS", [], false)];
    expect(kesinEslesme("APS", kesinBaglamKur(pasif, ciftBaglantisi(pasif)))).toBeNull();
  });
});
