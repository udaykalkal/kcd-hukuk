import { describe, expect, it } from "vitest";
import { emsalSirala, kapaliDaire, mahkemeDuzeyi } from "./sorguEmsalSira";

const BUGUN = "2026-12-05";
const k = (mahkeme: string, tarih: string, puan: number, kaynak = "yargitay") => ({ mahkeme, tarih, puan, kaynak });

describe("2.28: which court said it", () => {
  it("puts Anayasa Mahkemesi and İBK above general boards, those above chambers, regional and local courts below", () => {
    expect(mahkemeDuzeyi({ mahkeme: "", kaynak: "aym_bb" })).toBe(5);
    expect(mahkemeDuzeyi({ mahkeme: "Yargıtay İçtihadı Birleştirme Hukuk Genel Kurulu", kaynak: "yargitay" })).toBe(5);
    expect(mahkemeDuzeyi({ mahkeme: "Hukuk Genel Kurulu", kaynak: "yargitay" })).toBe(4);
    expect(mahkemeDuzeyi({ mahkeme: "Danıştay İdari Dava Daireleri Kurulu", kaynak: "danistay" })).toBe(4);
    expect(mahkemeDuzeyi({ mahkeme: "9. Hukuk Dairesi", kaynak: "yargitay" })).toBe(3);
    expect(mahkemeDuzeyi({ mahkeme: "İstanbul Bölge Adliye Mahkemesi 13. Hukuk Dairesi", kaynak: "emsal" })).toBe(2);
    expect(mahkemeDuzeyi({ mahkeme: "İstanbul 3. Asliye Ticaret Mahkemesi", kaynak: "emsal" })).toBe(1);
  });

  it("marks only a Yargıtay chamber above the twelve the law keeps", () => {
    expect(kapaliDaire({ mahkeme: "13. Hukuk Dairesi", kaynak: "yargitay" })).toBe(true);
    expect(kapaliDaire({ mahkeme: "Yargıtay 21. Ceza Dairesi", kaynak: "ofis" })).toBe(true);
    expect(kapaliDaire({ mahkeme: "12. Hukuk Dairesi", kaynak: "yargitay" })).toBe(false);
    expect(kapaliDaire({ mahkeme: "Danıştay 13. Daire", kaynak: "danistay" })).toBe(false);
    expect(kapaliDaire({ mahkeme: "Ankara Bölge Adliye Mahkemesi 25. Hukuk Dairesi", kaynak: "emsal" })).toBe(false);
    expect(kapaliDaire({ mahkeme: "İstanbul BAM 14. Hukuk Dairesi", kaynak: "emsal" })).toBe(false);
    expect(kapaliDaire({ mahkeme: "3. Hukuk Dairesi", kaynak: "ofis" })).toBe(false);
  });
});

describe("2.28: the order of the results", () => {
  const eskiYerel = k("İstanbul 1. Asliye Hukuk Mahkemesi", "2012-05-01", 70, "emsal");
  const yeniKurul = k("Hukuk Genel Kurulu", "2025-03-01", 66);
  const ilgisizYeni = k("9. Hukuk Dairesi", "2026-11-01", 10);
  const cokIlgili = k("İzmir 2. İş Mahkemesi", "2010-01-01", 98, "emsal");

  it("lets a higher and newer court pass a close score, never a far one", () => {
    expect(emsalSirala([eskiYerel, yeniKurul, ilgisizYeni, cokIlgili], { sira: "ilgili", bugun: BUGUN, adet: 4 })).toEqual([cokIlgili, yeniKurul, eskiYerel, ilgisizYeni]);
  });

  it("'En yeni' reorders the best ones by date and brings in nothing unrelated only because it is new", () => {
    expect(emsalSirala([eskiYerel, yeniKurul, ilgisizYeni, cokIlgili], { sira: "yeni", bugun: BUGUN, adet: 3 })).toEqual([yeniKurul, eskiYerel, cokIlgili]);
  });

  it("keeps the machine's order when no scores come and a decision without a date goes last in 'En yeni'", () => {
    const a = { mahkeme: "2. Hukuk Dairesi", kaynak: "yargitay", tarih: "" };
    const b = { mahkeme: "2. Hukuk Dairesi", kaynak: "yargitay", tarih: "" };
    const c = { mahkeme: "2. Hukuk Dairesi", kaynak: "yargitay", tarih: "2020-01-01" };
    expect(emsalSirala([a, b], { sira: "ilgili", bugun: BUGUN, adet: 5 })).toEqual([a, b]);
    expect(emsalSirala([a, c], { sira: "yeni", bugun: BUGUN, adet: 5 })[0]).toBe(c);
  });
});
