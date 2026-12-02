import { describe, expect, it } from "vitest";
import { sahteTabloDeposu } from "../hesap/sahteTablolar";
import { hesapSonucu } from "../hesap/sonuc";
import { tabloOkumaci } from "../hesap/tabloOkumaci";
import { TARIFE_GUNU_KURALLARI, tarifeGunu, tarifeGunuSatiri } from "./tarifeGunu";
import { TARIFE_TABLOLARI } from "./tarifeSatiri";

describe("20-K-04: which day decides a tariff (D-3), as data and one function", () => {
  it("every tariff table of the decision table has one row, AAÜT and the existing ones carry the approval of 02.12.2026, the rest wait", () => {
    for (const t of TARIFE_TABLOLARI.filter((x) => !x.startsWith("gelir-vergisi"))) expect(TARIFE_GUNU_KURALLARI.filter((k) => k.tablo === t), t).toHaveLength(1);
    for (const t of ["aaut-maktu", "aaut-dilim", "aaut", "bilirkisi", "sgk-parametreleri", "gecikme-zammi"]) expect(TARIFE_GUNU_KURALLARI.find((k) => k.tablo === t)?.avukatOnayi, t).toBe("2026-12-02");
    for (const t of ["harclar", "veraset-tarifesi", "kdv-oranlari", "damga-vergisi"]) expect(TARIFE_GUNU_KURALLARI.find((k) => k.tablo === t)?.avukatOnayi, t).toBeNull();
  });

  it("the lawyer's day wins, then the form's own day, then the calculation day", () => {
    const bugun = "2026-11-23";
    expect(tarifeGunu("harc", {}, "harclar", bugun)).toEqual({ gun: bugun, neden: "hesap günü", onayli: false });
    expect(tarifeGunu("harc", { tarifeGunu: "2027-02-01" }, "harclar", bugun)).toMatchObject({ gun: "2027-02-01", neden: "elle seçildi" });
    expect(tarifeGunu("icra-vekalet", { yardimGunu: "2027-01-05" }, "aaut-maktu", bugun)).toEqual({ gun: "2027-01-05", neden: "hukuki yardımın tamamlandığı gün", onayli: true });
    expect(tarifeGunu("icra-dosya", { takip: "2026-01-10", hesap: "2026-11-01" }, "icra-harclari", bugun, "İcra takibi başvurma harcı").gun).toBe("2026-01-10");
    expect(tarifeGunu("icra-dosya", { takip: "2026-01-10", hesap: "2026-11-01" }, "icra-harclari", bugun, "Tahsil harcı · haciz öncesi").gun).toBe("2026-11-01");
    expect(tarifeGunu("icra-vekalet", { yardimGunu: "bozuk" }, "aaut-maktu", bugun).gun).toBe(bugun);
  });

  it("every result prints the tariff day of the tables it read; an unconfirmed rule says so", () => {
    const r = hesapSonucu("harc", { alanlar: { tur: "karar", deger: "100.000,00" } }, tabloOkumaci(sahteTabloDeposu(), "2026-11-23"), "2026-11-23");
    expect(r.ok && r.tarifeGunleri).toEqual(["Tarife günü: 23.11.2026 (hesap günü) · tarife günü: avukat onayı bekliyor"]);
    const v = hesapSonucu("vekalet", { alanlar: { is: "maktu", yer: "Asliye hukuk mahkemesi", kabul: "100.000,00" } }, tabloOkumaci(sahteTabloDeposu(), "2026-11-23"), "2026-11-23");
    expect(v.ok && v.tarifeGunleri).toContain("Tarife günü: 23.11.2026 (hükmün verildiği gün)".replace("hükmün verildiği gün", "hesap günü"));
    expect(tarifeGunuSatiri({ gun: "2027-01-05", neden: "elle seçildi", onayli: true })).toBe("Tarife günü: 05.01.2027 (elle seçildi)");
  });

  it("a calculation that reads no tariff table prints no tariff day", () => {
    const r = hesapSonucu("sira-cetveli", { alanlar: { dagitilacak: "100.000,00", masraf: "0,00" }, listeler: { alacaklilar: [["A", "1", "50.000,00"]] } }, tabloOkumaci(sahteTabloDeposu(), "2026-11-23"), "2026-11-23");
    expect(r.ok && r.tarifeGunleri).toEqual([]);
  });

  it("the tariff of the day the lawyer chose is the one read", () => {
    const depo = sahteTabloDeposu({ "harclar": [{ a: "Maktu karar ve ilam harcı", b: 100 }, { a: "2027 · Maktu karar ve ilam harcı", b: 999 }] });
    const o = tabloOkumaci(depo, "2026-11-23");
    o.tarifeBagla((t, a) => tarifeGunu("harc", { tarifeGunu: "2027-02-01" }, t, "2026-11-23", a));
    expect(o.deger("harclar", "Maktu karar ve ilam harcı")).toBe(999);
    expect(o.tarifeGunleri()).toHaveLength(1);
  });
});
