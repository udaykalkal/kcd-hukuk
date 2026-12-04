import { describe, expect, it } from "vitest";
import { akilliEylem, satirEylemi, type AkilliGirdi } from "./akilliEylem";

const BOS: AkilliGirdi = { tur: "dava", durum: "Derdest", asama: "Dilekçeler", sonTutanak: "", bekleyen: undefined, durusmaGunu: null };
const girdi = (p: Partial<AkilliGirdi>): AkilliGirdi => ({ ...BOS, ...p });

describe("17-U-03: the one primary action of a file page, chosen by fixed rules", () => {
  it("rule 1: a hearing awaiting its result", () => {
    expect(akilliEylem(girdi({ bekleyen: { kayit: "E-0007" } }))).toEqual({ tur: "sonuc", etiket: "Duruşma sonucu gir", kayit: "E-0007" });
  });
  it("a deadline puts no paper button in the header: papers are asked of the Asistan", () => {
    expect(akilliEylem(girdi({ durusmaGunu: null })).tur).toBe("yeni");
  });
  it("rule 3: a hearing within three days opens the preparation (a dava has that tab)", () => {
    expect(akilliEylem(girdi({ durusmaGunu: 3 }))).toEqual({ tur: "hazirlik", etiket: "Duruşma hazırlığı" });
    expect(akilliEylem(girdi({ durusmaGunu: 0 })).tur).toBe("hazirlik");
    expect(akilliEylem(girdi({ durusmaGunu: 4 })).tur).toBe("yeni");
    expect(akilliEylem(girdi({ tur: "icra", durusmaGunu: 2 })).tur).toBe("yeni");
  });
  it("rule 4: a decided file, or a mediation that ended without agreement, goes on", () => {
    expect(akilliEylem(girdi({ durum: "Karara çıktı" }))).toEqual({ tur: "devam", etiket: "Devam dosyası aç" });
    expect(akilliEylem(girdi({ tur: "icra", durum: "Karara çıktı" })).tur).toBe("devam");
    expect(akilliEylem(girdi({ tur: "arabuluculuk", sonTutanak: "02.11.2026" })).tur).toBe("devam");
    expect(akilliEylem(girdi({ tur: "arabuluculuk", asama: "Anlaşılamadı" })).tur).toBe("devam");
    expect(akilliEylem(girdi({ tur: "arabuluculuk" })).tur).toBe("yeni");
  });
  it("rule 5: otherwise + Yeni", () => {
    expect(akilliEylem(BOS)).toEqual({ tur: "yeni", etiket: "+ Yeni" });
  });
  it("the rules keep their order: result, then hearing, then going on", () => {
    const hepsi = girdi({ bekleyen: { kayit: "E-1" }, durusmaGunu: 1, durum: "Karara çıktı" });
    expect(akilliEylem(hepsi).tur).toBe("sonuc");
    expect(akilliEylem({ ...hepsi, bekleyen: undefined }).tur).toBe("hazirlik");
    expect(akilliEylem({ ...hepsi, bekleyen: undefined, durusmaGunu: null }).tur).toBe("devam");
  });
});

describe("17-U-03: the same choice on one row of Bugün or Takvim", () => {
  it("a deadline row offers no paper button", () => {
    expect(satirEylemi({ tur: "sure", dosyaTur: "dava", kalanGun: 2 })).toBeNull();
  });
  it("a hearing row within three days offers the preparation of a dava; one awaiting its result already has its own button", () => {
    expect(satirEylemi({ tur: "durusma", dosyaTur: "dava", kalanGun: 2 })).toEqual({ tur: "hazirlik", etiket: "Duruşma hazırlığı" });
    expect(satirEylemi({ tur: "durusma", dosyaTur: "dava", kalanGun: 5 })).toBeNull();
    expect(satirEylemi({ tur: "durusma", dosyaTur: "icra", kalanGun: 1 })).toBeNull();
    expect(satirEylemi({ tur: "durusma", dosyaTur: "dava", kalanGun: 0, bekliyor: true })).toBeNull();
    expect(satirEylemi({ tur: "durusma", dosyaTur: "dava", kalanGun: 2, sonuclu: true })).toBeNull();
  });
});
