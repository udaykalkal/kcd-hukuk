import { describe, expect, it } from "vitest";
import { RESMI_TABLOLAR } from "../../../alan/hukuk/sorgular";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { ikiHaftaIcindeMi, oranTamCoz } from "./oranIstemci";
import { kararCumlesi, kararGrupla, kararListesi, kaynakAdi, sonucSatiri } from "./kararListesi";

const g = (ad: string, satirlar: TabloGorunumu["satirlar"] = []): TabloGorunumu => {
  const tanim = RESMI_TABLOLAR.find((t) => t.ad === ad)!;
  return { tanim, durum: satirlar.length ? "Kayıtlı" : "Değer yok", satirlar, elle: null, gecmis: [], bozuk: false };
};
const gorunum = [g("ticari-avans", [{ a: "2026-07-01", goster: "01.07.2026", b: "37,00" }]), g("tufe"), g("kidem-tavani")];
const tam = (ek: Record<string, unknown> = {}) =>
  oranTamCoz({ acik: true, son4: "1234", sonKontrol: "2026-12-02T08:00:00.000Z", hata: null, oneriler: [], ...ek })!;

describe("20-UB-04: the proposals as a person decides on them", () => {
  it("20-UB-08: the window of the lists is today and the thirteen days before it, nothing older, nothing from the future", () => {
    expect(ikiHaftaIcindeMi("2026-12-02", "2026-12-02")).toBe(true);
    expect(ikiHaftaIcindeMi("2026-11-19", "2026-12-02")).toBe(true);
    expect(ikiHaftaIcindeMi("2026-11-18", "2026-12-02")).toBe(false);
    expect(ikiHaftaIcindeMi("2026-12-03", "2026-12-02")).toBe(false);
    expect(ikiHaftaIcindeMi("yarın", "2026-12-02")).toBe(false);
  });

  it("a rate row reads as table, period, old to new, a source's name and the calculators it moves", () => {
    const t = tam({ oneriler: [{ tablo: "ticari-avans", a: "2027-01-01", b: 48.25, kaynak: "TCMB EVDS · TP.AB.A02" }] });
    const [s] = kararListesi(t, gorunum);
    expect(s).toMatchObject({ tabloBaslik: "Ticari avans faizi", donem: "01.01.2027", eski: "%37,00", yeni: "%48,25", kaynakAdi: "TCMB", tur: "oneri" });
    expect(s!.hesaplar.length).toBeGreaterThan(0);
    expect(JSON.stringify(s!.kaynakAdi)).not.toMatch(/TP\./);
  });

  it("a figure with no old row says Kayıt yok, and the raw 3095 source string becomes a name", () => {
    const t = tam({ oneriler: [{ tablo: "yasal-faiz", a: "2026-07-01", b: 10.75, kaynak: "3095 m.2/2 · 31.12: %10.75 (2022-12-31)" }] });
    const [s] = kararListesi(t, [g("yasal-faiz"), ...gorunum]);
    expect(s).toMatchObject({ eski: "Kayıt yok", yeni: "%10,75", kaynakAdi: "3095 sayılı Kanun" });
  });

  it("the rows that only fill past periods are in the list too, tagged, and a rejected one is in neither", () => {
    const eski = { tablo: "ticari-avans", a: "2023-01-01", b: 21.5, kaynak: "TCMB EVDS" };
    const eski2 = { tablo: "ticari-avans", a: "2024-01-01", b: 50, kaynak: "TCMB EVDS" };
    const t = tam({ gecmisDonemler: [{ tablo: "ticari-avans", adet: 2, satirlar: [eski, eski2] }] });
    expect(kararListesi(t, gorunum).map((s) => [s.tur, s.donem])).toEqual([["gecmis", "01.01.2023"], ["gecmis", "01.01.2024"]]);
    const anahtar = kararListesi(t, gorunum)[0]!.anahtar;
    const red = tam({ gecmisDonemler: [{ tablo: "ticari-avans", adet: 2, satirlar: [eski, eski2] }], reddedilenler: [{ anahtar, tablo: "ticari-avans", a: "2023-01-01", b: 21.5, kaynak: "x", kim: "a@b.c", tarih: "2026-12-01T00:00:00Z", neden: "" }] });
    expect(kararListesi(red, gorunum)).toHaveLength(1);
  });

  it("a row read out of a source's text shows its quote and the source's name, and keeps its own key", () => {
    const t = tam({ adaylar: [{ anahtar: "aday|kidem-tavani|2026-07-01 – 2026-12-31|64948.77", kaynak: "belge-kidem", tablo: "kidem-tavani", satir: { a: "2026-07-01 – 2026-12-31", b: 64948.77 }, kaynakMetni: "01.07.2026 – 31.12.2026 64.948,77", kaynakAdresi: "https://www.csgb.gov.tr/liste.pdf" }] });
    const [s] = kararListesi(t, gorunum);
    expect(s).toMatchObject({ tur: "aday", anahtar: "aday|kidem-tavani|2026-07-01 – 2026-12-31|64948.77", kaynakAdi: "Çalışma Bakanlığı kıdem tavanı listesi", alinti: "01.07.2026 – 31.12.2026 64.948,77", kaynakAdres: "https://www.csgb.gov.tr/liste.pdf" });
    expect(s!.donem).toBe("01.07.2026 – 31.12.2026");
  });

  it("a source address outside .gov.tr is never offered as a link", () => {
    const t = tam({ adaylar: [{ anahtar: "a1", kaynak: "belge-kidem", tablo: "kidem-tavani", satir: { a: "2026-07-01 – 2026-12-31", b: 1000 }, kaynakMetni: "x", kaynakAdresi: "https://kotu.example.com/x" }] });
    expect(kararListesi(t, gorunum)[0]!.kaynakAdres).toBeUndefined();
  });

  it("grouped by table or by source, in the order of first appearance", () => {
    const t = tam({ oneriler: [{ tablo: "ticari-avans", a: "2027-01-01", b: 48, kaynak: "TCMB EVDS" }, { tablo: "tufe", a: "2026-10-01", b: 3150.1, kaynak: "TCMB EVDS" }, { tablo: "ticari-avans", a: "2027-07-01", b: 47, kaynak: "TCMB EVDS" }] });
    const l = kararListesi(t, gorunum);
    expect(kararGrupla(l, "tablo").map((x) => [x.baslik, x.satirlar.length])).toEqual([["Ticari avans faizi", 2], ["TÜFE (2003=100)", 1]]);
    expect(kararGrupla(l, "kaynak").map((x) => [x.baslik, x.satirlar.length])).toEqual([["TCMB", 3]]);
  });

  it("kaynakAdi never returns a code or a raw string", () => {
    for (const ham of ["TCMB EVDS · TP.AB.A02", "TCMB EVDS (örnek)", "GİB · GVK m.103 · 2027", "belge-bilirkisi", "belge-tanik", "3095 m.2/2 · 31.12: %10.75"]) expect(kaynakAdi(ham)).not.toMatch(/TP\.|belge-|m\.2\/2|EVDS/);
  });

  it("the result line says what was approved and what waits, and why", () => {
    const s = kararListesi(tam({ oneriler: [{ tablo: "tufe", a: "2026-10-01", b: 3150.1, kaynak: "TCMB EVDS" }] }), gorunum)[0]!;
    expect(sonucSatiri("Resmî tablo önerileri · 9 onaylandı", 10, [{ neden: "kıdem tavanı 2027 girilmemiş", satir: s }])).toBe("9 onaylandı · 1 bekliyor: TÜFE (2003=100): kıdem tavanı 2027 girilmemiş");
    expect(sonucSatiri("Resmî tablo önerileri · 4 onaylandı · 1 bekliyor (Aynı gün için bir değer var)", 5, [])).toBe("4 onaylandı · 1 bekliyor: Aynı gün için bir değer var");
    expect(sonucSatiri("Resmî tablo önerileri · 3 onaylandı", 3, [])).toBe("3 onaylandı");
  });
});

describe("2.20.1: a row read from a source's text is gone once the table holds it", () => {
  it("the money the table holds is spelled 64.948,77; the candidate's figure 64948.77 is the same figure", () => {
    const ad = { anahtar: "aday|kidem-tavani|2026-07-01 – 2026-12-31|64948.77", kaynak: "belge-kidem", tablo: "kidem-tavani", satir: { a: "2026-07-01 – 2026-12-31", b: 64948.77 }, kaynakMetni: "x", kaynakAdresi: "" };
    const var_ = [g("kidem-tavani", [{ a: "2026-07-01 – 2026-12-31", goster: "x", b: "64.948,77" }])];
    expect(kararListesi(tam({ adaylar: [ad] }), var_)).toEqual([]);
    const baska = [g("kidem-tavani", [{ a: "2026-07-01 – 2026-12-31", goster: "x", b: "60.000,00" }])];
    expect(kararListesi(tam({ adaylar: [ad] }), baska)).toHaveLength(1);
  });
});

describe("2.20.1: a decided proposal stays gone only while the table holds a row for its period", () => {
  const oneri = { tablo: "ticari-avans", a: "2027-01-01", b: 48.25, kaynak: "TCMB EVDS · TP.AB.A02" };
  const karar = (anahtar: string) => ({ anahtar, tablo: "ticari-avans", a: "2027-01-01", b: 48.25, kim: "ayse@example.test", tarih: "2026-12-02T08:00:00Z" });
  it("saved with another figure: the row is there, the proposal is gone", () => {
    const t0 = tam({ oneriler: [oneri] });
    const anahtar = kararListesi(t0, gorunum)[0]!.anahtar;
    const yazildi = [g("ticari-avans", [{ a: "2026-07-01", goster: "01.07.2026", b: "%37,00" }, { a: "2027-01-01", goster: "01.01.2027", b: "%49" }])];
    expect(kararListesi(tam({ oneriler: [oneri], islenenler: [karar(anahtar)] }), yazildi)).toEqual([]);
  });
  it("the save was taken back (the row is gone): the proposal waits again", () => {
    const anahtar = kararListesi(tam({ oneriler: [oneri] }), gorunum)[0]!.anahtar;
    expect(kararListesi(tam({ oneriler: [oneri], islenenler: [karar(anahtar)] }), gorunum)).toHaveLength(1);
  });
});

describe("2.20.1: the sentence", () => {
  const x = (donem: string) => ({ tabloBaslik: "Ticari avans faizi", donem, eski: "%37,00", yeni: "%48,25" });
  it("never glues a suffix to a date: 2026 and 2027 both say tarihinden", () => {
    for (const d of ["01.07.2026", "01.01.2027", "01.01.2023"]) {
      expect(kararCumlesi(x(d)).duz).toBe(`Ticari avans faizi: ${d} tarihinden itibaren %48,25 (şimdi %37,00)`);
      expect(kararCumlesi(x(d)).duz).not.toMatch(/\d'(d[ae]n|[ae])\b/);
    }
  });
  it("under a table heading the name is left out; without one it starts the sentence", () => {
    expect(kararCumlesi(x("01.01.2027"), false).duz).toBe("01.01.2027 tarihinden itibaren %48,25 (şimdi %37,00)");
    expect(kararCumlesi({ ...x("01.01.2027"), eski: "Kayıt yok" }).duz).toBe("Ticari avans faizi: 01.01.2027 tarihinden itibaren %48,25");
  });
});
