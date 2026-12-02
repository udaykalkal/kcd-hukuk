import { describe, expect, it } from "vitest";
import { herHesap } from "../alan/hesap/herHesap";
import { sahteGirdi } from "../alan/hesap/sahteHesapGirdi";
import { sahteTabloDeposu } from "../alan/hesap/sahteTablolar";
import { hesapSonucu } from "../alan/hesap/sonuc";
import { tabloOkumaci } from "../alan/hesap/tabloOkumaci";
import { hesapKatalogu } from "../alan/hesap/sorguKatalog";
import { BUGUN, geciciSorunlari } from "./sahteHesapAltin";

describe("20-K-09: a temporary figure for one calculation", () => {
  it("for each of the 74: every table-fed field can be overridden, the result carries the note and the tables stay as they were", () => {
    herHesap((h) => expect(geciciSorunlari(h), h.id).toEqual([]));
  });

  it("a figure typed for a table value replaces the table's for this calculation only, and says so", () => {
    const h = hesapKatalogu().find((x) => x.id === "harc")!;
    const g = sahteGirdi(h);
    const normal = hesapSonucu("harc", g, tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
    const ozel = hesapSonucu("harc", { ...g, gecici: { "harclar|Karar ve ilam harcı oranı": "10" } }, tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
    if (!normal.ok || !ozel.ok) throw new Error("refused");
    expect(ozel.buyuk).not.toBe(normal.buyuk);
    expect(ozel.uyarilar).toContain("Resmî tablo yerine bu hesaba özel değer kullanıldı: Harçlar tarifesi · Karar ve ilam harcı oranı");
    expect(normal.uyarilar.join()).not.toContain("özel değer");
  });

  it("a typed value in a table-fed field of a general calculator is named by the field's label", () => {
    const h = hesapKatalogu().find((x) => x.id === "kidem")!;
    const r = hesapSonucu("kidem", { alanlar: { ...sahteGirdi(h).alanlar, tavan: "10.000,00" } }, tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
    expect(r.ok && r.geciciDegerler).toEqual(["Kıdem tazminatı tavanı"]);
  });
});
