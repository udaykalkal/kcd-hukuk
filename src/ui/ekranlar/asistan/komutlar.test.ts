import { describe, expect, it } from "vitest";
import { KOMUTLAR, komutAra, komutSuz, komutuCikar } from "./komutlar";

const adlar = (q: string) => komutSuz(KOMUTLAR, q).map((k) => k.kimlik);

describe("the command list", () => {
  it("holds the eleven jobs (one only for an open paper) and /model, /maskele, /yeni", () => {
    expect(KOMUTLAR).toHaveLength(14);
    expect(KOMUTLAR.slice(11).map((k) => k.ad)).toEqual(["model", "maskele", "yeni"]);
  });

  it("typing filters; Turkish letters are optional", () => {
    expect(adlar("oz")[0]).toBe("ozetle");
    expect(adlar("ozetle")).toEqual(adlar("özetle"));
    expect(adlar("dilekce")).toEqual(["dilekce"]);
    expect(adlar("sureler")[0]).toBe("takvim");
    expect(adlar("")).toHaveLength(14);
    expect(adlar("zzz")).toEqual([]);
    expect(adlar("duzenle")).toEqual(["duzenle"]);
  });

  it("a word inside the name also finds the command", () => {
    expect(adlar("emsal")[0]).toBe("emsal");
    expect(adlar("gecir")).toEqual(["gozden"]);
  });
});

describe("the slash word", () => {
  it("is found at the start and after a space, never inside a word", () => {
    expect(komutAra("/oz", 3)).toEqual({ bas: 0, son: 3, sorgu: "oz" });
    expect(komutAra("iki belge /oz", 13)).toEqual({ bas: 10, son: 13, sorgu: "oz" });
    expect(komutAra("tarih 1/2", 9)).toBeNull();
    expect(komutAra("merhaba", 7)).toBeNull();
    expect(komutAra("/", 1)).toEqual({ bas: 0, son: 1, sorgu: "" });
  });

  it("taking it out leaves the typed text and one space", () => {
    expect(komutuCikar("iki belge /oz", 10, 13)).toBe("iki belge");
    expect(komutuCikar("Kira /oz alacağı", 5, 8)).toBe("Kira alacağı");
    expect(komutuCikar("/oz kira alacağı", 0, 3)).toBe("kira alacağı");
  });
});
