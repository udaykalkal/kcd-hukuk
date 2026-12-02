import { describe, expect, it } from "vitest";
import { RESMI_TABLOLAR } from "../alan/hukuk/sorgular";
import { oneriSatirlari, type OranOnerisi } from "./resmiOran";
import type { TabloGorunumu } from "./resmiGirdi";

/**
 * 2.20.1: a proposal whose figure the table already holds is gone. The table's view writes a rate as the page shows it
 * ("%39,75", never "39,75"; money as "64.948,77"), so the comparison reads numbers, not the two spellings.
 */
const tablo = (ad: string, satirlar: TabloGorunumu["satirlar"]): TabloGorunumu => ({ tanim: RESMI_TABLOLAR.find((t) => t.ad === ad)!, durum: "Kayıtlı", satirlar, elle: null, gecmis: [], bozuk: false });
const o = (t: string, a: string, b: number): OranOnerisi => ({ tablo: t, a, b, kaynak: "TCMB EVDS · TP.X" });

describe("2.20.1: a figure already in the table is not proposed again, in whatever spelling the view holds it", () => {
  it("a rate (ticari avans, yasal faiz): the view says %39,75, the proposal says 39.75", () => {
    const g = [tablo("ticari-avans", [{ a: "2026-07-01", goster: "01.07.2026", b: "%39,75" }]), tablo("yasal-faiz", [{ a: "2026-07-01", goster: "01.07.2026", b: "%10,75" }])];
    expect(oneriSatirlari([o("ticari-avans", "2026-07-01", 39.75), o("yasal-faiz", "2026-07-01", 10.75)], g, new Set())).toEqual([]);
  });
  it("the stored figure is the proposal rounded to three decimals, as approving writes it", () => {
    const g = [tablo("ticari-avans", [{ a: "2026-07-01", goster: "01.07.2026", b: "%39,75" }])];
    expect(oneriSatirlari([o("ticari-avans", "2026-07-01", 39.7501)], g, new Set())).toEqual([]);
  });
  it("another figure for the same day is still a proposal, to correct the row", () => {
    const g = [tablo("ticari-avans", [{ a: "2026-07-01", goster: "01.07.2026", b: "%39,75" }])];
    const s = oneriSatirlari([o("ticari-avans", "2026-07-01", 40)], g, new Set());
    expect(s).toHaveLength(1);
    expect(s[0]?.komut).toBe("resmiTabloSatirDuzelt");
    expect(s[0]?.girdi.beklenenB).toBe("%39,75");
  });
  it("the income-tax bracket's per cent: the row holds %15, the proposal 15", () => {
    const c = { tablo: "gelir-vergisi", alan: "1. dilim oranı", a: "2027-01-01", b: 15, kaynak: "GİB · GVK m.103 · 2027" };
    const g = [tablo("gelir-vergisi", [{ a: "2027 · 1. dilim oranı", goster: "2027", b: "%15" }])];
    expect(oneriSatirlari([c], g, new Set())).toEqual([]);
  });
});
