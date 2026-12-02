import { describe, expect, it } from "vitest";
import { alanEtiketi, hataMetni, reddedilenMetni, zorunluAlanMetni } from "./hata";

describe("18-SON-02: a refused model key says whose key it was", () => {
  it("an office key and the lawyer's own key each have their sentence; unknown keeps today's", () => {
    expect(hataMetni("anahtar_red", { kaynak: "ofis" })).toBe("Ofis modeli şu an çalışmıyor. Yöneticiye haber verin.");
    expect(hataMetni("anahtar_red", { kaynak: "kendi" })).toBe("Anahtarınız kabul edilmedi.");
    expect(hataMetni("anahtar_red")).toBe("Anahtar kabul edilmedi.");
    expect(hataMetni("anahtar_red", { kaynak: "baska" })).toBe("Anahtar kabul edilmedi.");
  });
});


describe("19-K-03 field errors in words", () => {
  it("an empty required field is named by its visible label, never by the internal name", () => {
    expect(zorunluAlanMetni(["neden"])).toBe("Neden yazın");
    expect(zorunluAlanMetni(["is"])).toBe("Ne yapılacak yazın");
    expect(zorunluAlanMetni(["son"])).toBe("Son gün yazın");
  });
  it("a field the lawyer picks from a list says 'seçin'", () => {
    expect(zorunluAlanMetni(["sorumlu"])).toBe("Sorumlu seçin");
    expect(zorunluAlanMetni(["dosya"])).toBe("Dosya seçin");
    expect(zorunluAlanMetni(["m"])).toBe("Müvekkil seçin");
  });
  it("several fields are listed once each with the right verb", () => {
    expect(zorunluAlanMetni(["neden", "sorumlu", "neden"])).toBe("Neden yazın, Sorumlu seçin");
  });
  it("an unknown internal name is never shown: it falls back to the plain sentence", () => {
    expect(zorunluAlanMetni(["xyzAlani"])).toBe("Bu alan boş bırakılamaz.");
    expect(zorunluAlanMetni([])).toBe("Bu alan boş bırakılamaz.");
    expect(alanEtiketi("xyzAlani")).toBeNull();
    expect(alanEtiketi("kayitNolar")).toBe("Kayıtlar");
  });
  it("reddedilenMetni: required-field refusals use the labels, other codes keep their sentence and {alan}", () => {
    expect(reddedilenMetni("zorunlu_alan", ["neden"])).toBe("Neden yazın");
    expect(reddedilenMetni("zorunlu_alan", undefined)).toBe("Bu alan boş bırakılamaz.");
    expect(reddedilenMetni("alan_bu_turde_yok", ["tur"], { })).toBe("Tür bu dosya türünde yok.");
    expect(reddedilenMetni("saat_gecersiz", ["saat"])).toBe("Saat SS:DD olmalı.");
    for (const s of [reddedilenMetni("zorunlu_alan", ["neden"]), reddedilenMetni("zorunlu_alan", ["is", "son"])]) expect(s).not.toMatch(/Alan:/);
  });
  it("19-SB-06: a caller that hands the raw field names in {alan} never puts them on screen", () => {
    // yazimKomut passes { alan: "neden, xyz" } beside the names
    expect(reddedilenMetni("alan_salt_okunur", ["neden"], { alan: "neden" })).toBe("Neden başka kayıttan gelir; burada değişmez.");
    expect(reddedilenMetni("alan_salt_okunur", ["kunye", "xyzAlani"], { alan: "kunye, xyzAlani" })).toBe("Künye başka kayıttan gelir; burada değişmez.");
    expect(reddedilenMetni("alan_salt_okunur", ["xyzAlani"], { alan: "xyzAlani" })).toBe("Bu alan başka kayıttan gelir; burada değişmez.");
    expect(reddedilenMetni("gecersiz_secim", undefined)).toBe("Bu alan: listedeki değerlerden biri olmalı.");
  });
});
