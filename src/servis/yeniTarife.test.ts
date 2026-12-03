import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { herHesap } from "../alan/hesap/herHesap";
import { sahteGirdi } from "../alan/hesap/sahteHesapGirdi";
import { sahteTabloDeposu, sahteYeniTarifeSatirlari } from "../alan/hesap/sahteTablolar";
import { tabloOkumaci } from "../alan/hesap/tabloOkumaci";
import { hesapYurut } from "../alan/hesap/hesapYurut";
import { TARIFE_TABLOLARI } from "../alan/hukuk/tarifeSatiri";
import { tabloDegeri } from "../alan/hukuk/tablolar";
import { ALTIN_YENI_KLASOR, BUGUN, BUGUN_YENI, altinOku, altinYeniOku, altinYeniYolu, json, yeniTarifeSonucu } from "./sahteHesapAltin";

describe("20-K-04: two years live in one table (the second golden set: next year's rows entered)", () => {
  if (process.env.HESAP_ALTIN_YAZ === "1") {
    it("writes the second golden set", () => {
      mkdirSync(ALTIN_YENI_KLASOR, { recursive: true });
      herHesap((h) => writeFileSync(altinYeniYolu(h.id), `${JSON.stringify({ id: h.id, ...(yeniTarifeSonucu(h, BUGUN_YENI) as object) }, null, 2)}\n`));
    });
  }

  it("with the next year's rows entered, a calculation of this year is byte-identical to the first golden set (74)", () => {
    herHesap((h) => expect(json({ id: h.id, ...(yeniTarifeSonucu(h, BUGUN) as object) }), h.id).toEqual(altinOku(h.id)));
  });

  it("a calculation of the next year equals the second golden set (74), and uses the new rows where it reads a tariff table", () => {
    const fark = herHesap((h) => {
      expect(existsSync(altinYeniYolu(h.id)), `${h.id}.json`).toBe(true);
      expect(json({ id: h.id, ...(yeniTarifeSonucu(h, BUGUN_YENI) as object) }), h.id).toEqual(altinYeniOku(h.id));
      return JSON.stringify(altinYeniOku(h.id)) !== JSON.stringify(altinOku(h.id));
    });
    // the calculators of the day-bound tariff tables must move (the rest read form-year tariffs, or no table)
    for (const id of ["harc", "gider", "vekalet", "arabuluculuk-dilimli", "tanik", "damga", "tahsil-harci", "tapuharci", "sermayegider", "kdv", "sigortalimiti", "vergigecikme", "veraset"]) {
      expect(fark.find((x) => x.h.id === id)?.sonuc, id).toBe(true);
    }
    // 2.22 (R-4, D2): the wage-bound calculators read the stamp rate on the wage period's day (the exit day, or the typed wage day), not on the day pressed:
    // the same input pressed in 2027 gives the 2026 figure, so the second golden set equals the first in what is printed as the result
    for (const id of ["ihbar", "kotuniyet", "ayrimcilik", "sendikal", "iseiade"]) {
      const a = altinOku(id) as { sonuc: unknown };
      const b = altinYeniOku(id) as { sonuc: unknown };
      expect(JSON.stringify(b.sonuc), id).toBe(JSON.stringify(a.sonuc));
    }
  });

  it("each of the 22 tables, by name: a 2027 row entered, a 2026 day is unchanged and a 2027 day uses it", () => {
    const ok = TARIFE_TABLOLARI.map((tablo) => {
      const eski = sahteTabloDeposu();
      const yeni = sahteTabloDeposu(sahteYeniTarifeSatirlari());
      const satirlar = sahteYeniTarifeSatirlari()[tablo] ?? [];
      // the first value name of the table that has a 2027 row
      const adi = satirlar.map((s) => /^(?:\d{4} · |\d{4}-\d{2}-\d{2} – \d{4}-\d{2}-\d{2} · )(.+)$/.exec(s.a)?.[1]).find((x) => x !== undefined);
      expect(adi, `${tablo}: a 2027 row`).toBeDefined();
      const once = tabloDegeri(eski, tablo, "2026-06-15", adi);
      const sonra26 = tabloDegeri(yeni, tablo, "2026-06-15", adi);
      const sonra27 = tabloDegeri(yeni, tablo, "2027-03-10", adi);
      expect(once, `${tablo}: 2026 read`).not.toBeNull();
      expect(sonra26?.deger, `${tablo}: 2026 unchanged`).toBe(once?.deger);
      expect(sonra27?.deger, `${tablo}: 2027 uses the new row`).not.toBe(once?.deger);
      expect(sonra27?.donem.bas.startsWith("2027"), tablo).toBe(true);
      return tablo;
    });
    expect(ok).toHaveLength(22);
  });

  it("a store with only the legacy undated rows answers every day as before, the day after the new row's year says nothing", () => {
    const d = sahteTabloDeposu();
    expect(tabloDegeri(d, "kdv-oranlari", "2031-01-01", "Genel KDV oranı")?.deger).toBe(20_000);
    const yeni = sahteTabloDeposu(sahteYeniTarifeSatirlari());
    expect(tabloDegeri(yeni, "kdv-oranlari", "2028-06-01", "Genel KDV oranı")?.sonrasi).toBe(true);
    expect(tabloOkumaci(yeni, "2028-06-01").metin("kdv-oranlari", "2028-06-01", "Genel KDV oranı")).toBeUndefined();
  });

  it("a store with only the legacy asgari row keeps its figure; the asgari screen's ceiling follows the form's day", () => {
    const legacy = sahteTabloDeposu({ "asgari-ucret": [{ a: "Brüt asgari ücret", b: 2_500_000 }] });
    expect(tabloDegeri(legacy, "asgari-ucret", "2026-05-05", "Brüt asgari ücret")?.deger).toBe(2_500_000);
    const g = { alanlar: { brut: "100.000,00", tarih: "2026-03-20" } };
    const a = hesapYurut("asgari", g, tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
    const b = hesapYurut("asgari", { alanlar: { ...g.alanlar, tarih: "2026-09-20" } }, tabloOkumaci(sahteTabloDeposu(), BUGUN), BUGUN);
    expect(JSON.stringify(a)).toContain("64.948,77");
    expect(JSON.stringify(b)).toContain("70.000,00");
    void sahteGirdi;
  });
});
