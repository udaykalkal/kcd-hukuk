import { describe, expect, it } from "vitest";
import { SEKME, baglam, type SahteSecenek } from "../dosya/sahteDepo";
import type { KomutSonuc } from "../ortak";
import { sekmeAnalizi, type EskiSekme } from "./donusum";
import { masrafSekmesiTasi, mutabakatFormulleri, olcut, tasimaDogrula } from "./tasima";

const BAS = ["TARİH", "NEVİ", "AÇIKLAMA", "GELİR", "GİDER", "BAKİYE"];
const S: SahteSecenek = {
  masraf: [{ kayit: "X-0041-k1", tarih: "01.01.2026", muvekkilNo: "M-0007", nevi: "Avans", gelir: "1,00" }],
  ekip: [{ kisa: "AY", ad: "A", aktif: "E" }],
};
const sekme = (...satirlar: string[][]): EskiSekme => ({ ad: "KURGU LTD", sinif: "muvekkil", muvekkilNo: "M-0007", grid: [[], [], [], BAS, ...satirlar] });
const analiz = (s: EskiSekme) => sekmeAnalizi(s, new Set(["M-0007"]), new Set());
const C1 = [["10.01.2026", "Avans", "Avans", "5.000,00", "", "5.000,00"], ["03.02.2026", "Harç", "Harç", "", "1.234,50", "3.765,50"]];
const g = (s: SahteSecenek = {}) => baglam({ ...S, ...s });
const ok = { kelime: "DEFTERE TAŞI" };
const adimlar = (r: KomutSonuc) => (r.durum === "plan" ? r.plan.adimlar : []);

describe("masrafSekmesiTasi", () => {
  it("C10: one new row per line, at the end, with its source tab and row; numbers follow the ledger", () => {
    const s = sekme(...C1, ["", "", "", "", "", "=E5-F5"]);
    const a = adimlar(masrafSekmesiTasi(g(), { komutId: "k", sekme: s, analiz: analiz(s), onay: ok }));
    expect(a).toHaveLength(2);
    expect(a[0]).toMatchObject({ tur: "ekle", kayitNo: "X-0042-k1", degerler: { tarih: "10.01.2026", nevi: "Avans", gelir: "5.000,00", kaynakSekme: "KURGU LTD", kaynakSatir: "5", muvekkilNo: "M-0007", durum: "" } });
    expect(a[1]).toMatchObject({ degerler: { gider: "1.234,50", kaynakSatir: "6" } });
    expect(a.some((x) => x.tur === "ekle" && x.sekme.sekmeId !== SEKME.masraf)).toBe(false);
  });
  it("C11: a text amount stays text, the line is İncelenecek with its words", () => {
    const s = sekme(...C1, ["06.03.2026", "Posta", "Posta", "", "1.000 TL", ""]);
    const a = adimlar(masrafSekmesiTasi(g(), { komutId: "k", sekme: s, analiz: analiz(s), onay: ok }));
    expect(a[2]).toMatchObject({ degerler: { gider: "1.000 TL", durum: "İncelenecek", uyari: "Tutar metin olarak yazılmış" } });
  });
  it("C12, C13 and the gates", () => {
    const sapik = sekme(C1[0] ?? [], ["03.02.2026", "Harç", "Harç", "", "1.234,50", "3.865,50"]);
    expect(masrafSekmesiTasi(g(), { komutId: "k", sekme: sapik, analiz: analiz(sapik), onay: ok })).toMatchObject({ kod: "sekme_tasinamaz", p: { neden: "bakiye farkı" } });
    const s = sekme(...C1);
    expect(masrafSekmesiTasi(g(), { komutId: "k", sekme: s, analiz: analiz(s), onay: { kelime: "DEFTERE TASI" } })).toMatchObject({ kod: "onay_kelimesi_yanlis" });
    expect(masrafSekmesiTasi(g({ masrafKapali: true }), { komutId: "k", sekme: s, analiz: analiz(s), onay: ok })).toMatchObject({ kod: "masraf_canli_yazilmaz" });
  });
});

describe("tasimaDogrula", () => {
  const s = sekme(...C1);
  const a = analiz(s);
  const iyi = [{ kaynakSatir: 5, gelir: 500000, gider: 0 }, { kaynakSatir: 6, gelir: 0, gider: 123450 }];
  it("C14: every copied amount equals the old tab, else the tab is undone", () => {
    expect(tasimaDogrula(a, s, s, iyi)).toEqual({ tamam: true });
    expect(tasimaDogrula(a, s, s, [iyi[0] ?? iyi[0]!, { kaynakSatir: 6, gelir: 0, gider: 123400 }])).toEqual({ tamam: false, fark: "satır 6 tutarı" });
    expect(tasimaDogrula(a, s, s, [iyi[0]!])).toEqual({ tamam: false, fark: "satır sayısı" });
    expect(tasimaDogrula(a, s, sekme(...C1, ["x"]), iyi)).toEqual({ tamam: false, fark: "eski sekme analizden sonra değişti" });
  });
});

describe("mutabakatFormulleri", () => {
  it("criteria never read text as wildcards", () => {
    expect(olcut("A*B?")).toBe("A~*B~?");
    expect(olcut("=x")).toBe("=~=x".replace("~=", "="));
    expect(olcut("<5")).toBe("=<5");
  });
  it("C15: one row per tab, semicolons, differences rounded to two places", () => {
    const r = mutabakatFormulleri(["AYŞE YILMAZ", "O'Neil"]);
    expect(r).toHaveLength(2);
    expect(r[0]?.[3]).toContain("SUMIFS('MASRAF DEFTERİ'!H:H;'MASRAF DEFTERİ'!S:S;\"AYŞE YILMAZ\")");
    expect(r[1]?.[1]).toBe("=SUM('O''Neil'!D5:D)");
    expect(r[0]?.[5]).toBe("=ROUND(B2-D2;2)");
    expect(r[1]?.[6]).toBe("=ROUND(C3-E3;2)");
  });
});
