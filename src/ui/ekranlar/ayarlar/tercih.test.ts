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
  it("starts light, with a 15 minute lock", () => {
    expect(tercihOkuMetin(null)).toMatchObject({ tema: "acik", kilit: 15, sayfa: "ben" });
  });

  it("keeps a valid choice and drops a broken one, and forgets what the old chooser stored", () => {
    expect(tercihOkuMetin('{"tema":"koyu","kilit":60,"sayfa":"asistan"}').sayfa).toBe("asistan");
    expect(tercihOkuMetin('{"giris":"anahtar","saglayici":"openai"}')).not.toHaveProperty("giris");
    expect(tercihOkuMetin('{"tema":"mavi","kilit":0}')).toMatchObject({ tema: "acik", kilit: 15 });
    expect(tercihOkuMetin("bozuk")).toMatchObject({ tema: "acik" });
  });
});

describe("palet", () => {
  it("starts on Gökyüzü and knows the four Apple themes and Klasik mavi (R-DS-1)", () => {
    expect(tercihOkuMetin(null).palet).toBe("gokyuzu");
    expect(PALETLER.map((p) => p.id)).toEqual(["gokyuzu", "klasik", "lagun", "zumrut", "alacakaranlik", "pudra"]);
    expect(PALETLER.map((p) => p.ad)).toEqual(["Gökyüzü", "Klasik mavi", "Lagün", "Zümrüt", "Alacakaranlık", "Pudra"]);
  });

  it("keeps a valid choice, drops an unknown one", () => {
    expect(tercihOkuMetin('{"palet":"lagun"}').palet).toBe("lagun");
    expect(tercihOkuMetin('{"palet":"pembe"}').palet).toBe("gokyuzu");
    expect(tercihOkuMetin('{"tema":"koyu"}').palet).toBe("gokyuzu");
  });

  it("R-DS-1: Klasik mavi can be chosen and read back; a stored choice of another palette is untouched", () => {
    expect(tercihOkuMetin('{"palet":"klasik"}').palet).toBe("klasik");
    for (const id of ["gokyuzu", "lagun", "zumrut", "alacakaranlik", "pudra"]) expect(tercihOkuMetin(`{"palet":"${id}"}`).palet).toBe(id);
  });
});
