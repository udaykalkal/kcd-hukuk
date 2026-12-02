import { describe, expect, it } from "vitest";
import { PALETLER, sayfaOku, tercihOkuMetin } from "./tercih";

describe("sayfaOku", () => {
  it("knows the four pages and reads every earlier page id as the page that holds its cards now", () => {
    for (const g of ["ben", "ofis", "asistan", "veri"]) expect(sayfaOku(g)).toBe(g);
    expect(sayfaOku("baglanti")).toBe("veri");
    expect(sayfaOku("yonetim")).toBe("veri");
    expect(sayfaOku("buro")).toBe("ofis");
    expect(sayfaOku("takvim")).toBe("ofis");
    expect(tercihOkuMetin('{"sayfa":"takvim"}').sayfa).toBe("ofis");
    expect(sayfaOku("yok")).toBeNull();
    expect(tercihOkuMetin('{"sayfa":"baglanti"}').sayfa).toBe("veri");
  });
});

describe("tercihOkuMetin", () => {
  it("starts light and holds no dead lock setting", () => {
    expect(tercihOkuMetin(null)).toMatchObject({ tema: "acik", sayfa: "ben" });
    expect(Object.keys(tercihOkuMetin(null))).not.toContain("kilit");
  });

  it("keeps a valid choice and drops a broken one, and forgets what the old chooser stored", () => {
    expect(tercihOkuMetin('{"tema":"koyu","kilit":60,"sayfa":"asistan"}').sayfa).toBe("asistan");
    expect(tercihOkuMetin('{"giris":"anahtar","saglayici":"openai"}')).not.toHaveProperty("giris");
    expect(tercihOkuMetin('{"tema":"mavi","kilit":0}')).toMatchObject({ tema: "acik" });
    expect(tercihOkuMetin("bozuk")).toMatchObject({ tema: "acik" });
  });
});

describe("palet", () => {
  it("2.21: starts on Klasik mavi and knows six looks (Gökyüzü is gone)", () => {
    expect(tercihOkuMetin(null).palet).toBe("klasik");
    expect(PALETLER.map((p) => p.id)).toEqual(["klasik", "grafit", "lagun", "zumrut", "alacakaranlik", "pudra"]);
    expect(PALETLER.map((p) => p.ad)).toEqual(["Klasik mavi", "Grafit", "Lagün", "Zümrüt", "Alacakaranlık", "Pudra"]);
  });

  it("keeps a valid choice, drops an unknown one", () => {
    expect(tercihOkuMetin('{"palet":"lagun"}').palet).toBe("lagun");
    expect(tercihOkuMetin('{"palet":"pembe"}').palet).toBe("klasik");
    expect(tercihOkuMetin('{"tema":"koyu"}').palet).toBe("klasik");
  });

  it("2.21: a stored Gökyüzü (removed) reads as Klasik mavi", () => {
    expect(tercihOkuMetin('{"palet":"gokyuzu"}').palet).toBe("klasik");
  });

  it("R-DS-1: Klasik mavi can be chosen and read back; a stored choice of another palette is untouched", () => {
    expect(tercihOkuMetin('{"palet":"klasik"}').palet).toBe("klasik");
    for (const id of ["grafit", "lagun", "zumrut", "alacakaranlik", "pudra"]) expect(tercihOkuMetin(`{"palet":"${id}"}`).palet).toBe(id);
  });
});
