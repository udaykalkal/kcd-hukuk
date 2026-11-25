import { describe, expect, it } from "vitest";
import { RESMI_TABLOLAR } from "../../../alan/hukuk/sorgular";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { yenilemeNotu } from "./yenilemeNotu";

const tablo = (ad: string, o: Partial<TabloGorunumu> = {}): TabloGorunumu => ({ tanim: RESMI_TABLOLAR.find((t) => t.ad === ad)!, durum: "Kayıtlı", satirlar: [], elle: null, gecmis: [], bozuk: false, ...o });
const oran = (ad: string, a: string) => tablo(ad, { satirlar: [{ a, goster: a, b: "1" }] });
const param = (ad: string, z: string) => tablo(ad, { satirlar: [{ a: "Brüt asgari ücret", goster: "x", b: "1" }], gecmis: [{ z, kim: "AY", ne: "x" }] });

describe("yenilemeNotu", () => {
  it("a yearly table last entered before this year is flagged from 15 January", () => {
    expect(yenilemeNotu(oran("yasal-faiz", "2026-06-01"), "2027-01-15")).toBe("2027 tarifesi henüz girilmedi");
    expect(yenilemeNotu(oran("yasal-faiz", "2026-06-01"), "2027-01-14")).toBe("");
    expect(yenilemeNotu(oran("yasal-faiz", "2027-01-01"), "2027-03-01")).toBe("");
  });
  it("a parameter table is judged by its last change", () => {
    expect(yenilemeNotu(param("aaut", "10.01.2026 09:00"), "2027-02-01")).toBe("2027 tarifesi henüz girilmedi");
    expect(yenilemeNotu(tablo("aaut", { satirlar: [{ a: "Nispi oran", goster: "x", b: "1" }], elle: { kim: "AY", z: "20.01.2027" } }), "2027-02-01")).toBe("");
  });
  it("asgari ücret and kıdem tavanı are also due after 15 July", () => {
    expect(yenilemeNotu(param("asgari-ucret", "05.01.2026 10:00"), "2026-07-14")).toBe("");
    expect(yenilemeNotu(param("asgari-ucret", "05.01.2026 10:00"), "2026-07-15")).toBe("Temmuz 2026 değeri henüz girilmedi");
    expect(yenilemeNotu(param("kidem-tavani", "05.07.2026 10:00"), "2026-11-26")).toBe("");
    expect(yenilemeNotu(param("aaut", "05.01.2026 10:00"), "2026-11-26")).toBe("");
  });
  it("nothing for an empty table, an unknown day, the price indices or the program's own tables", () => {
    expect(yenilemeNotu(tablo("yasal-faiz"), "2027-02-01")).toBe("");
    expect(yenilemeNotu(tablo("aaut", { satirlar: [{ a: "Nispi oran", goster: "x", b: "1" }] }), "2027-02-01")).toBe("");
    expect(yenilemeNotu(oran("tufe", "2025-01-01"), "2027-02-01")).toBe("");
    expect(yenilemeNotu(tablo("adli-tatil"), "2027-02-01")).toBe("");
  });
});
