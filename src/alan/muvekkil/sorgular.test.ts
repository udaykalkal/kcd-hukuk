import { describe, expect, it } from "vitest";
import { TUR } from "../../sema/tur";
import { SEKME, sahteDepo, type Satir } from "../dosya/sahteDepo";
import type { Referans } from "../dosya/depo";
import { birlestirmeAdaylari, ciftAnahtari, muvekkilTarafi, olasiCiftler } from "./sorgular";

const m = (kayit: string, ad: string, ek: Satir = {}): Satir => ({ kayit, ad, tur: "Tüzel kişi", durum: "Aktif", buro: "KCD", sorumlu: "AY", ...ek });
const dava = (no: string, mno: string, ek: Satir = {}): Satir => ({ kayit: no, buro: "KCD", durum: "Derdest", merci: "İst. 1. Asliye", muvekkil: "x", muvekkilNo: mno, acilis: "02.03.2026", ...ek });
const ref = (sekme: string, kayitNo: string, ham: string, sekmeId: number): Referans => ({ sekme, dosya: "fGelir", sekmeId, kayitNo, alan: "muvekkilNo", numaralar: [ham], ham, etiket: null });

/** A small office: APS twice, a same-VKN pair, a same-phone pair, a different-people pair and a merged record. */
const OFIS = [
  m("M-0081", "APS", { telefon: "0532 111 22 33" }),
  m("M-0249", "APS Ltd. Şti."),
  m("M-0100", "Kurgu Yapı", { vergi: "1234567890" }),
  m("M-0101", "Başka Ad Tamamen", { vergi: "1234567890" }),
  m("M-0102", "Ahmet Yılmaz", { telefon: "+90 (532) 777 88 99", eposta: "A@Ornek.test" }),
  m("M-0103", "Mehmet Demir", { telefon: "0532 777 88 99" }),
  m("M-0104", "Veli Kaya", { eposta: "a@ornek.test" }),
  m("M-0110", "Zeta Hukuk", { farkliKisiler: "M-0111" }),
  m("M-0111", "Zeta Hukuk", { farkliKisiler: "M-0110" }),
  m("M-0120", "Eski Ad", { durum: "Birleştirildi" }),
  m("M-0121", "Eski Ad"),
  m("M-0130", "Demir"),
  m("M-0131", "Demir Çelik"),
];

describe("olasiCiftler", () => {
  const depo = sahteDepo({ muvekkil: OFIS, dava: [], icra: [] });
  const cift = olasiCiftler(depo);
  const nedeni = (x: string, y: string) => cift.find((c) => c.anahtar === ciftAnahtari(x, y))?.nedenler;

  it("finds the same client written twice, with the reason", () => {
    expect(nedeni("M-0081", "M-0249")).toEqual(["aynı ad"]);
    expect(nedeni("M-0249", "M-0081")).toEqual(["aynı ad"]);
    expect(nedeni("M-0130", "M-0131")).toEqual(["ad biri öbürünü içeriyor"]);
  });
  it("the same VKN, the same phone (written differently) and the same e-mail (case does not matter)", () => {
    expect(nedeni("M-0100", "M-0101")).toEqual(["aynı VKN/TCKN"]);
    expect(nedeni("M-0102", "M-0103")).toEqual(["aynı telefon/e-posta"]);
    expect(nedeni("M-0102", "M-0104")).toEqual(["aynı telefon/e-posta"]);
  });
  it("names equal once the company kind is left out are 'aynı ad'", () => {
    const d = sahteDepo({ muvekkil: [m("M-0001", "Hakan Gıda A.Ş."), m("M-0002", "HAKAN GIDA")], dava: [] });
    expect(olasiCiftler(d)[0]?.nedenler).toEqual(["aynı ad"]);
  });
  it("leaves out pairs marked different people, merged records and dismissed pairs", () => {
    expect(nedeni("M-0110", "M-0111")).toBeUndefined();
    expect(cift.some((c) => c.a.no === "M-0120" || c.b.no === "M-0120")).toBe(false);
    const ayri = olasiCiftler(depo, { ayri: new Set([ciftAnahtari("M-0081", "M-0249")]) });
    expect(ayri.some((c) => c.anahtar === ciftAnahtari("M-0081", "M-0249"))).toBe(false);
    expect(ayri.length).toBe(cift.length - 1);
  });
  it("a line shared by many clients is not a sign of one client", () => {
    const adlar = ["Alfa", "Beta", "Gama", "Delta", "Epsilon", "Zeta", "Eta"];
    const hat = adlar.map((a, i) => m(`M-02${i}0`, `Kişi ${a}`, { telefon: "0212 555 00 00" }));
    expect(olasiCiftler(sahteDepo({ muvekkil: hat, dava: [] }))).toEqual([]);
  });
  it("gives each side its number, name, kind, büro, counts of every kind of record, the last movement and the filled fields", () => {
    const d = sahteDepo({
      muvekkil: [m("M-0081", "APS", { telefon: "0532 111 22 33", adres: "Kadıköy" }), m("M-0249", "APS Ltd. Şti.")],
      dava: [dava("D-0201", "M-0249"), dava("D-0202", "M-0249", { acilis: "01.01.2020" })],
      icra: [],
      durusma: [{ kayit: "E-0001-k1", dosya: "D-0201", tarih: "03.12.2026", saat: "10:00" }, { kayit: "E-0002-k1", dosya: "D-0201", tarih: "01.06.2026", saat: "10:00" }],
      digerReferanslar: [ref(TUR.tahsilat, "T-0001", "M-0249", SEKME.tahsilat), ref(TUR.tahsilat, "T-0002", "M-0249", SEKME.tahsilat), ref(TUR.masraf, "X-0001", "M-0249", SEKME.masraf), ref(TUR.anlasma, "A-0001", "M-0249", SEKME.anlasma), ref(TUR.yazisma, "YZ-0001", "M-0249", SEKME.yazisma)],
    });
    const c = olasiCiftler(d, { bugun: "2026-11-23" })[0];
    expect(c?.a).toMatchObject({ no: "M-0081", ad: "APS", tur: "Tüzel kişi", buro: "KCD", alanlar: { telefon: "0532 111 22 33", adres: "Kadıköy", tur: "Tüzel kişi", sorumlu: "AY" }, sayilar: { dosya: 0, satir: 0 }, sonHareket: "" });
    expect(c?.b.sayilar).toEqual({ dosya: 2, durusma: 2, tahsilat: 2, masraf: 1, anlasma: 1, diger: 1, satir: 7 });
    expect(c?.b.sonHareket).toBe("2026-06-01");
  });
});

describe("muvekkilTarafi and birlestirmeAdaylari", () => {
  const depo = sahteDepo({ muvekkil: OFIS, dava: [], icra: [] });
  it("one side by number", () => {
    expect(muvekkilTarafi(depo, "M-0081", "2026-11-23")?.ad).toBe("APS");
    expect(muvekkilTarafi(depo, "M-7777", "2026-11-23")).toBeNull();
  });
  it("the picker's candidates leave out the record itself and merged records, by name", () => {
    const l = birlestirmeAdaylari(depo, "M-0081");
    expect(l.some((x) => x.no === "M-0081")).toBe(false);
    expect(l.some((x) => x.no === "M-0120")).toBe(false);
    expect(l.some((x) => x.no === "M-0249")).toBe(true);
  });
});

describe("the counts of a müvekkil include rows that still carry the number of a record merged into it", () => {
  it("a masraf row left on the going number counts under the surviving record", () => {
    const d = sahteDepo({
      muvekkil: [m("M-0081", "APS", { durum: "Birleştirildi", not: "→ M-0249 ile birleştirildi (25.11.2026, AY)" }), m("M-0249", "APS Ltd. Şti.")],
      dava: [],
      icra: [],
      digerReferanslar: [ref(TUR.masraf, "X-0001", "M-0081", SEKME.masraf), ref(TUR.masraf, "X-0002", "M-0249", SEKME.masraf)],
    });
    expect(muvekkilTarafi(d, "M-0249", "2026-11-23")?.sayilar).toMatchObject({ masraf: 2, satir: 2 });
    expect(muvekkilTarafi(d, "M-0081", "2026-11-23")?.sayilar).toMatchObject({ masraf: 0, satir: 0 });
  });
});
