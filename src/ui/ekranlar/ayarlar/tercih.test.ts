import { describe, expect, it } from "vitest";
import { PALETLER, anahtarGecerli, apiEkle, profilGiris, saglayiciAdi, sayfaOku, tercihOkuMetin } from "./tercih";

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

  it("keeps a valid choice and drops a broken one", () => {
    expect(tercihOkuMetin(null).giris).toBe("sor");
    expect(tercihOkuMetin('{"tema":"koyu","kilit":60,"sayfa":"asistan","saglayici":"openai","giris":"anahtar"}').giris).toBe("anahtar");
    expect(tercihOkuMetin('{"giris":"sifre"}').giris).toBe("sor");
    expect(tercihOkuMetin('{"tema":"koyu","kilit":60,"sayfa":"asistan","saglayici":"openai"}').sayfa).toBe("asistan");
    expect(tercihOkuMetin('{"tema":"mavi","kilit":0}')).toMatchObject({ tema: "acik", kilit: 15 });
    expect(tercihOkuMetin("bozuk")).toMatchObject({ tema: "acik" });
    expect(tercihOkuMetin('{"saglayici":"Baska Firma"}').saglayici).toBe("Baska Firma");
    expect(saglayiciAdi("  ")).toBeNull();
  });
});

describe("profilGiris", () => {
  it("opens an account with email and password and keeps any provider on that person", () => {
    const ilk = profilGiris([], "Avukat@Ornek.com", "gizli");
    if (!ilk.ok) throw new Error(ilk.kod);
    expect(ilk.deger.yeni).toBe(true);
    expect(ilk.deger.profil.id).toBe("avukat@ornek.com");
    const tekrar = profilGiris(ilk.deger.liste, "avukat@ornek.com", "yanlis");
    expect(tekrar.ok).toBe(false);
    const anahtar = apiEkle(ilk.deger.profil, "Baska Firma", "sk-ornek-anahtar", "ofis");
    if (!anahtar.ok) throw new Error(anahtar.kod);
    expect(anahtar.deger.apiler.map((a) => a.saglayici)).toEqual(["Baska Firma"]);
  });
});

describe("anahtarGecerli", () => {
  it("accepts a real key and refuses a short one", () => {
    expect(anahtarGecerli("sk-ornek-anahtar")).toBe(true);
    expect(anahtarGecerli("kisa")).toBe(false);
    expect(anahtarGecerli("   ")).toBe(false);
  });
});

describe("palet", () => {
  it("starts on Gökyüzü and knows the four Apple themes", () => {
    expect(tercihOkuMetin(null).palet).toBe("gokyuzu");
    expect(PALETLER.map((p) => p.id)).toEqual(["gokyuzu", "lagun", "zumrut", "alacakaranlik"]);
    expect(PALETLER.map((p) => p.ad)).toEqual(["Gökyüzü", "Lagün", "Zümrüt", "Alacakaranlık"]);
  });

  it("keeps a valid choice, drops an unknown one", () => {
    expect(tercihOkuMetin('{"palet":"lagun"}').palet).toBe("lagun");
    expect(tercihOkuMetin('{"palet":"pembe"}').palet).toBe("gokyuzu");
    expect(tercihOkuMetin('{"tema":"koyu"}').palet).toBe("gokyuzu");
  });
});
