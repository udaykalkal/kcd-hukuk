import { describe, expect, it } from "vitest";
import { onayKontrol, sekmeAnalizi, type EskiSekme } from "./donusum";

const BAS = ["TARİH", "NEVİ", "AÇIKLAMA", "GELİR", "GİDER", "BAKİYE"];
const grid = (...satirlar: (string | number)[][]) => [[], [], [], BAS, ...satirlar];
const sekme = (g: EskiSekme["grid"], ek: Partial<EskiSekme> = {}): EskiSekme => ({ ad: "AYŞE YILMAZ", sinif: "muvekkil", muvekkilNo: "M-0101", grid: g, ...ek });
const M = new Set(["M-0101"]);
const hic = new Set<string>();
const C1 = [["10.01.2026", "Avans", "Avans", "5.000,00", "", "5.000,00"], ["03.02.2026", "Harç", "Harç", "", "1.234,50", "3.765,50"], ["", "", "", "", "", "=E5-F5"]];

describe("sekmeAnalizi", () => {
  it("C1: two lines, the empty formula row is not one; old and new agree", () => {
    const a = sekmeAnalizi(sekme(grid(...C1)), M, hic);
    expect(a.satirlar.map((s) => s.tur)).toEqual(["satir", "satir"]);
    expect(a.eski).toEqual({ gelir: 500000, gider: 123450, bakiye: 376550 });
    expect(a.yeni).toEqual(a.eski);
    expect(a.durum).toBe("uygulanacak");
  });
  it("C2: a text amount moves with its reason and counts in no sum", () => {
    const a = sekmeAnalizi(sekme(grid(...C1.slice(0, 2), ["06.03.2026", "Posta", "Posta", "", "1.000 TL", ""])), M, hic);
    expect(a.satirlar[2]).toMatchObject({ tur: "anlasilmayan", nedenler: ["tutar_metin"] });
    expect(a.durum).toBe("uygulanacak");
    expect(a.yeni.gider).toBe(123450);
  });
  it("C3: a balance typed by hand makes the tab unmovable", () => {
    const g = grid(C1[0] ?? [], ["03.02.2026", "Harç", "Harç", "", "1.234,50", "3.865,50"]);
    const a = sekmeAnalizi(sekme(g), M, hic);
    expect(a.satirlar[1]?.nedenler).toContain("bakiye_elle");
    expect(a).toMatchObject({ durum: "tasinmaz", neden: "bakiye farkı" });
    expect(a.eski.bakiye).toBe(386550);
    expect(a.yeni.bakiye).toBe(376550);
  });
  it("C4: a group tab line with no client number moves with none, never guessed", () => {
    const a = sekmeAnalizi(sekme(grid(["10.01.2026", "Avans", "x", "100,00", "", ""]), { sinif: "grup", muvekkilNo: "" }), M, hic);
    expect(a.satirlar[0]).toMatchObject({ nedenler: ["muvekkil_no_yok"], muvekkilNo: "" });
  });
  it("C5, C6, C7: not bound, an empty bound tab, one already in the ledger", () => {
    expect(sekmeAnalizi(sekme(grid(C1[0] ?? []), { sinif: "bagli_degil" }), M, hic).durum).toBe("bagli_degil");
    const bos = sekmeAnalizi(sekme(grid()), M, hic);
    expect(bos).toMatchObject({ durum: "uygulanacak", satirlar: [] });
    expect(sekmeAnalizi(sekme(grid(...C1)), M, new Set(["AYŞE YILMAZ"])).durum).toBe("uygulanmis");
  });
  it("C8, C9: a sub-total line and a value outside the table", () => {
    const a = sekmeAnalizi(sekme([[], [], [], BAS, C1[0] ?? [], ["ARA TOPLAM", "", "", "5.000,00", "", ""]]), M, hic);
    expect(a.satirlar[1]?.nedenler).toEqual(["ara_toplam"]);
    const g = [[], ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "x"], [], BAS];
    expect(sekmeAnalizi(sekme(g), M, hic).tabloDisi).toEqual([{ a1: "P2", tur: "sutun_disi" }]);
  });
  it("two amounts, no amount, a date that is not one, a client that is unknown", () => {
    const a = sekmeAnalizi(sekme(grid(["10.01.2026", "x", "x", "1,00", "2,00", ""], ["10.01.2026", "x", "x", "", "", ""], ["yarın", "x", "x", "1,00", "", ""]), { muvekkilNo: "M-0999" }), M, hic);
    expect(a.satirlar.map((s) => s.nedenler)).toEqual([["iki_tutar", "muvekkil_bilinmiyor"], ["tutar_yok", "muvekkil_bilinmiyor"], ["tarih_degil", "muvekkil_bilinmiyor"]]);
  });
});

describe("onayKontrol", () => {
  it("the word is read with Turkish rules; the person must be in the team", () => {
    expect(onayKontrol({ kelime: "DEFTERE TAŞI" }, "AY", ["AY"])).toBeNull();
    expect(onayKontrol({ kelime: "deftere taşı" }, "AY", ["AY"])).toBeNull();
    expect(onayKontrol({ kelime: "DEFTERE TASI" }, "AY", ["AY"])).toMatchObject({ kod: "onay_kelimesi_yanlis" });
    expect(onayKontrol({ kelime: "" }, "AY", ["AY"])).toMatchObject({ kod: "onay_kelimesi_yanlis" });
    expect(onayKontrol({ kelime: "DEFTERE TAŞI" }, "XX", ["AY"])).toMatchObject({ kod: "profil_yok" });
  });
});
