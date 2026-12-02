import { describe, expect, it } from "vitest";
import { herHesap } from "../alan/hesap/herHesap";
import { sahteGirdi } from "../alan/hesap/sahteHesapGirdi";
import { sahteTabloDeposu } from "../alan/hesap/sahteTablolar";
import { hesapSonucu, tutarlariOku } from "../alan/hesap/sonuc";
import { tabloOkumaci } from "../alan/hesap/tabloOkumaci";
import { hesapKatalogu } from "../alan/hesap/sorguKatalog";
import { BUGUN, sonucSorunlari } from "./sahteHesapAltin";

describe("20-K-06: one result shape for all 74 calculators", () => {
  it("every one of the 74 gives a HesapSonucu whose amounts equal today's printed figures (the golden files)", () => {
    herHesap((h) => expect(sonucSorunlari(h), h.id).toEqual([]));
  });

  it("reads figures out of a printed line, whole kuruş, signs kept", () => {
    expect(tutarlariOku("1. dilim: 0,00 TL - 600.000,00 TL arası 600.000,00 TL × %16 = 96.000,00 TL")).toEqual([0, 60_000_000, 60_000_000, 9_600_000]);
    expect(tutarlariOku("fark -1.234,56 TL")).toEqual([-123_456]);
    expect(tutarlariOku("yüzde 24 ve 3 gün")).toEqual([]);
  });

  it("a step that ends in '= <figure>' carries that figure and its formula", () => {
    const r = hesapSonucu("harc", sahteGirdi(hesapKatalogu().find((h) => h.id === "harc")!), tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const k = hesapSonucu("kidem", sahteGirdi(hesapKatalogu().find((h) => h.id === "kidem")!), tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
    if (!k.ok) throw new Error(k.metin);
    const son = k.adimlar.find((a) => a.ne.includes(" = 195.913,96 TL"));
    expect(son?.tutar).toBe(19_591_396);
    expect(son?.formul).toContain("×");
    expect(k.buyukTutar).toBe(19_442_697);
    expect(k.okumalar.map((o) => o.tablo).sort()).toEqual(["kidem-tavani", "sgk-parametreleri"]);
  });

  it("a calculator that cannot answer says why, in the one refusal shape (waiting, table missing, refusal)", () => {
    const bos = hesapSonucu("harc", { alanlar: {} }, tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
    expect(bos).toMatchObject({ ok: false });
    const tablosuz = hesapSonucu("harc", { alanlar: { tur: "karar", deger: "100.000,00" } }, tabloOkumaci(sahteTabloDeposu({ harclar: [] }), BUGUN), BUGUN);
    expect(tablosuz).toMatchObject({ ok: false, eksikTablo: true });
    const sira = hesapSonucu("sira-cetveli", { alanlar: {} }, tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
    expect(sira).toMatchObject({ ok: false, bekle: true });
    const gen = hesapSonucu("kidem", { alanlar: { giris: "2023-03-15", cikis: "2026-03-20", aylik: "100.000,00" } }, tabloOkumaci(sahteTabloDeposu({ "kidem-tavani": [] }), BUGUN), BUGUN);
    expect(gen).toMatchObject({ ok: false, eksikTablo: "Kıdem tazminatı tavanı" });
    expect(hesapSonucu("yok-boyle-bir-hesap", { alanlar: {} }, tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN)).toMatchObject({ ok: false });
  });

  it("the second figure of the interest calculators is kept", () => {
    const h = hesapKatalogu().find((x) => x.id === "faiz-kismi")!;
    const r = hesapSonucu(h.id, sahteGirdi(h), tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
    expect(r.ok && r.ikinci?.buyuk).toBeTruthy();
  });
});
