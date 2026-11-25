import { describe, expect, it } from "vitest";
import { durumOku, durumYaz, etkinBoy, klavyeSonucu, saatYuksekligi, sutunDegistir, sutunGenisligi, surukleSonucu, tabloOku, yogunlukOku, type BolmeAyari } from "./boyut";

const yan: BolmeAyari = { varsayilan: 360, min: 300, max: 640, seritBoy: 40 };
const yuzde: BolmeAyari = { varsayilan: 50, min: 35, max: 70 };

describe("bölme maddesi", () => {
  it("sürükleme sınırlarda durur", () => {
    expect(surukleSonucu({ deger: 360, kapali: false }, 1000, "sol", 1, yan)).toEqual({ deger: 640, kapali: false });
    expect(surukleSonucu({ deger: 360, kapali: false }, -30, "sag", 1, yan)).toEqual({ deger: 390, kapali: false });
  });
  it("asgarinin 24 px altına inen sürükleme şeride kapanır, sonra dışarı çekince açılır", () => {
    const kapali = surukleSonucu({ deger: 360, kapali: false }, -100, "sol", 1, yan);
    expect(kapali.kapali).toBe(true);
    expect(etkinBoy(kapali, yan)).toBe(40);
    expect(surukleSonucu(kapali, 10, "sol", 1, yan)).toEqual({ deger: 300, kapali: false });
    expect(surukleSonucu(kapali, -10, "sol", 1, yan).kapali).toBe(true);
  });
  it("kapanamayan bölme asgarinde durur", () => {
    expect(surukleSonucu({ deger: 50, kapali: false }, -9999, "sol", 10, yuzde)).toEqual({ deger: 35, kapali: false });
  });
  it("yüzde biriminde piksel yüzdeye çevrilir", () => {
    expect(surukleSonucu({ deger: 50, kapali: false }, 100, "sag", 10, yuzde)).toEqual({ deger: 40, kapali: false });
  });
  it("klavye: ok 16 px, Home/End uçlar, Enter kapatır/açar", () => {
    const d = { deger: 360, kapali: false };
    expect(klavyeSonucu(d, "ArrowRight", "sol", 1, yan)).toEqual({ deger: 376, kapali: false });
    expect(klavyeSonucu(d, "ArrowRight", "sag", 1, yan)).toEqual({ deger: 344, kapali: false });
    expect(klavyeSonucu(d, "Home", "sol", 1, yan)?.deger).toBe(300);
    expect(klavyeSonucu(d, "End", "sol", 1, yan)?.deger).toBe(640);
    expect(klavyeSonucu(d, "Enter", "sol", 1, yan)).toEqual({ deger: 360, kapali: true });
    expect(klavyeSonucu({ deger: 360, kapali: true }, "ArrowRight", "sol", 1, yan)).toEqual({ deger: 360, kapali: false });
    expect(klavyeSonucu(d, "Enter", "sol", 10, yuzde)).toBeNull();
    expect(klavyeSonucu(d, "a", "sol", 1, yan)).toBeNull();
  });
  it("saklanan değer aralığa çekilir, bozuksa varsayılan", () => {
    expect(durumOku(durumYaz({ deger: 999, kapali: true }), yan)).toEqual({ deger: 640, kapali: true });
    expect(durumOku("{bozuk", yan)).toEqual({ deger: 360, kapali: false });
    expect(durumOku(durumYaz({ deger: 50, kapali: true }), yuzde).kapali).toBe(false);
  });
});

describe("tablo sütunları", () => {
  it("genişlik sınırlanır", () => {
    expect(sutunGenisligi(100, -500)).toBe(56);
    expect(sutunGenisligi(100, 40)).toBe(140);
  });
  it("son görünen sütun gizlenemez, bilinmeyen sütun saklanandan atılır", () => {
    const tumu = ["a", "b"];
    let d = sutunDegistir({ genislik: {}, gizli: [] }, "a", tumu);
    expect(d.gizli).toEqual(["a"]);
    d = sutunDegistir(d, "b", tumu);
    expect(d.gizli).toEqual(["a"]);
    expect(tabloOku(JSON.stringify({ g: { a: 100, x: 9 }, h: ["x", "b"] }), tumu)).toEqual({ genislik: { a: 100 }, gizli: ["b"] });
    expect(tabloOku(JSON.stringify({ h: ["a", "b"] }), tumu).gizli).toEqual([]);
  });
});

describe("yoğunluk ve saat", () => {
  it("bilinmeyen yoğunluk Rahat olur", () => {
    expect(yogunlukOku("siki")).toBe("siki");
    expect(yogunlukOku("x")).toBe("rahat");
  });
  it("saat yüksekliği 40–72 arasında", () => {
    expect(saatYuksekligi(72, "+")).toBe(72);
    expect(saatYuksekligi(40, "-")).toBe(40);
    expect(saatYuksekligi(56, "=")).toBe(60);
    expect(saatYuksekligi(56, "x")).toBeNull();
  });
});
