import { describe, expect, it } from "vitest";
import { SEKME, baglam, type SahteSecenek } from "../dosya/sahteDepo";
import type { KomutSonuc } from "../ortak";
import { sekmeAnalizi, type EskiSekme } from "./donusum";
import { masrafSekmesiTasi } from "./tasima";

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
