import { describe, expect, it } from "vitest";
import { okumaYap, TL } from "../deneme";
import { ICRA_ADLARI, ICRA_HARC } from "../usul/tablolar";
import { icraDosyaHesabi, tahsilHarci, type DosyaGirdisi } from "./dosya";
import type { HesapDonus } from "../ortak";

/**
 * 17-K-02 (open question a): today's reading of the collection fee (tahsil harcı) is that the rate is applied ON TOP of the debt
 * that is still owed (debt x rate), and that a payment made later carries the fee INSIDE it (payment x rate / (1 + rate)), so
 * paying the "toplam borç" clears exactly the debt. This pins that the two halves agree with each other for every stage and
 * several amounts. It does NOT say which reading the Harçlar Kanunu intends (see the written question in KANIT-2.17-K.md).
 */
const ok = (d: HesapDonus) => {
  if (!d.ok) throw new Error(`beklenen sonuç yok: ${d.metin}`);
  return d.cikti;
};
const kurus = (s: string): number => Math.round(Number(s.replace(/[^\d,]/g, "").replace(",", ".")) * 100);
const I = okumaYap({ [ICRA_HARC]: { [ICRA_ADLARI.tahsilOnce]: 4_550, [ICRA_ADLARI.tahsilSonra]: 9_100, [ICRA_ADLARI.tahsilSatis]: 11_380 } }, { "yasal-faiz": [{ a: "2025-01-01", b: 24_000 }] });

describe("tahsil harcı: the debt side and the payment side agree", () => {
  for (const evre of ["once", "sonra", "satis"] as const) {
    for (const ana of [100_000, 12_345.67, 999.99]) {
      it(`paying the total debt at the "${evre}" stage on ${ana} TL gives back exactly the debt (within one kuruş)`, () => {
        const g: DosyaGirdisi = { ana: TL(ana), faizTuru: "yasal", elleOran: null, faizBaslangic: null, takipGunu: "2026-04-01", hesapGunu: "2026-04-01", masraf: null, vekalet: null, acilisHarci: false, tahsilatlar: [], bugunEvre: evre };
        const toplam = ok(icraDosyaHesabi(g, I, "2026")).buyuk;
        const alacaga = ok(tahsilHarci(kurus(toplam) as never, evre, I, "2026")).ikinci ?? "";
        expect(Math.abs(kurus(alacaga) - TL(ana)), `${toplam} -> ${alacaga}`).toBeLessThanOrEqual(1);
      });
    }
  }
});
