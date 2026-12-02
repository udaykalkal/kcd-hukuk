import { describe, expect, it } from "vitest";
import { RESMI_TABLOLAR } from "../../../alan/hukuk/sorgular";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { bindeOnizleme, gunIsoya, kararVerenSatirlar, tabloSekli, yeniAnahtar } from "./tabloSekli";

const g = (ad: string, satirlar: { a: string; b: string }[]): TabloGorunumu => ({ tanim: RESMI_TABLOLAR.find((t) => t.ad === ad)!, durum: "Kayıtlı", satirlar: satirlar.map((s) => ({ ...s, goster: s.a })), elle: null, gecmis: [], bozuk: false });

describe("20-UB-05: the shape of every official table", () => {
  it("every table of RESMI_TABLOLAR has a shape, and the shapes are the ones of the inventory", () => {
    const sekiller = Object.fromEntries(RESMI_TABLOLAR.map((t) => [t.ad, tabloSekli(t)]));
    expect(Object.keys(sekiller)).toHaveLength(RESMI_TABLOLAR.length);
    expect(sekiller["yasal-faiz"]).toBe("gun");
    expect(sekiller["tufe"]).toBe("gun");
    expect(sekiller["asgari-ucret"]).toBe("ucret");
    expect(sekiller["bilirkisi"]).toBe("uzman");
    expect(sekiller["harclar"]).toBe("yillik");
    expect(sekiller["gelir-vergisi"]).toBe("yillik");
    expect(sekiller["aaut-maktu"]).toBe("donemli");
    expect(sekiller["aaut-dilim"]).toBe("donemli");
    expect(sekiller["adli-tatil"]).toBe("salt");
    for (const t of RESMI_TABLOLAR) expect(["gun", "yillik", "donemli", "ucret", "uzman", "tekil", "salt"]).toContain(sekiller[t.ad]);
  });

  it("the key of a new row is in the form of C-tablo", () => {
    expect(yeniAnahtar("yillik", { yil: "2027", ad: "Genel KDV oranı" })).toBe("2027 · Genel KDV oranı");
    expect(yeniAnahtar("donemli", { bas: "2026-11-01", son: "2027-10-31", ad: "PTT tebligat ücreti" })).toBe("2026-11-01 – 2027-10-31 · PTT tebligat ücreti");
    expect(yeniAnahtar("ucret", { bas: "2027-01-01", son: "2027-06-30" })).toBe("2027-01-01 – 2027-06-30");
    expect(yeniAnahtar("uzman", { kategori: "Genel", bas: "2026-01-01", son: "2026-12-31", dayanak: " Tarife " })).toBe("Genel | 2026-01-01 – 2026-12-31 | Tarife");
    expect(yeniAnahtar("gun", { gun: " 01.01.2027 " })).toBe("01.01.2027");
    expect(yeniAnahtar("tekil", { ad: "Taban ücret" })).toBe("Taban ücret");
  });

  it("the rows that decide the day: a rate row in force; per value name the year that covers it, else the undated row", () => {
    const faiz = g("yasal-faiz", [{ a: "2025-01-01", b: "24" }, { a: "2026-07-01", b: "37" }, { a: "2027-01-01", b: "40" }]);
    expect([...kararVerenSatirlar(faiz, "2026-12-02")]).toEqual(["2026-07-01"]);
    const kdv = g("kdv-oranlari", [{ a: "Genel KDV oranı", b: "20" }, { a: "2027 · Genel KDV oranı", b: "22" }, { a: "İndirimli KDV oranı", b: "10" }]);
    expect([...kararVerenSatirlar(kdv, "2026-12-02")].sort()).toEqual(["Genel KDV oranı", "İndirimli KDV oranı"]);
    expect([...kararVerenSatirlar(kdv, "2027-03-01")].sort()).toEqual(["2027 · Genel KDV oranı", "İndirimli KDV oranı"]);
    const ucret = g("asgari-ucret", [{ a: "2026-01-01 – 2026-12-31", b: "28075,50" }, { a: "2027-01-01 – 2027-12-31", b: "33000" }]);
    expect([...kararVerenSatirlar(ucret, "2027-02-01")]).toEqual(["2027-01-01 – 2027-12-31"]);
    const aaut = g("aaut-maktu", [{ a: "2026-01-01 – 2026-12-31 · Sulh hukuk mahkemesi", b: "20000" }, { a: "2027-01-01 – 2027-12-31 · Sulh hukuk mahkemesi", b: "24000" }]);
    expect([...kararVerenSatirlar(aaut, "2026-06-01")]).toEqual(["2026-01-01 – 2026-12-31 · Sulh hukuk mahkemesi"]);
  });

  it("‰ to % is exact and the preview says so; a figure that cannot be read gives none", () => {
    expect(bindeOnizleme("68,31")).toBe("= %6,831 olarak kaydedilecek");
    expect(bindeOnizleme("9,1")).toBe("= %0,91 olarak kaydedilecek");
    expect(bindeOnizleme("68,317")).toBeNull();
    expect(bindeOnizleme("abc")).toBeNull();
  });

  it("a typed day becomes an ISO day", () => {
    expect(gunIsoya("01.01.2027")).toBe("2027-01-01");
    expect(gunIsoya("2027-01-01")).toBe("2027-01-01");
  });
});
