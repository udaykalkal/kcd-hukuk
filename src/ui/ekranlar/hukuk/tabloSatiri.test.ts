import { describe, expect, it } from "vitest";
import { RESMI_TABLOLAR } from "../../../alan/hukuk/sorgular";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { tabloSatirlari, tabloSatiri } from "./tabloSatiri";

const g = (ad: string, satirlar: TabloGorunumu["satirlar"], elle: TabloGorunumu["elle"] = null): TabloGorunumu => ({
  tanim: RESMI_TABLOLAR.find((t) => t.ad === ad)!,
  durum: satirlar.length ? "Kayıtlı" : "Değer yok",
  satirlar,
  elle,
  gecmis: [],
  bozuk: false,
});

describe("tabloSatiri", () => {
  it("an empty table is 'no value'", () => {
    const s = tabloSatiri(g("aaut", []), "2026-11-25");
    expect(s).toMatchObject({ var: false, deger: "", tarih: "" });
  });
  it("a rate table shows the row in force today with its day", () => {
    const s = tabloSatiri(g("yasal-faiz", [{ a: "2025-01-01", goster: "01.01.2025", b: "9" }, { a: "2026-01-01", goster: "01.01.2026", b: "12" }, { a: "2027-01-01", goster: "01.01.2027", b: "15" }]), "2026-11-25");
    expect(s).toMatchObject({ var: true, deger: "%12", tarih: "yürürlük 01.01.2026" });
  });
  it("a parameter table lists its values and says when it was marked current", () => {
    const rows = [{ a: "Maktu asgari ücret", goster: "Maktu asgari ücret", b: "1" }, { a: "Nispi oran", goster: "Nispi oran", b: "2" }];
    expect(tabloSatiri(g("aaut", rows, { kim: "AY", z: "24.11.2026 10:00 · AY" }), "2026-11-25")).toMatchObject({ deger: "Maktu asgari ücret 1 · Nispi oran %2", tarih: "güncel olarak işaretli 24.11.2026", isaretsiz: false });
    expect(tabloSatiri(g("aaut", rows), "2026-11-25")).toMatchObject({ tarih: "güncel olarak işaretlenmedi", isaretsiz: true });
  });
  it("a program-owned table says so", () => {
    expect(tabloSatiri(g("adli-tatil", []), "2026-11-25")).toMatchObject({ var: true, salt: true, deger: "Programın kendi verisi" });
  });
  it("the missing ones come first, program tables last, the rest keep their order", () => {
    const l = tabloSatirlari([g("yasal-faiz", [{ a: "2026-01-01", goster: "01.01.2026", b: "1" }]), g("adli-tatil", []), g("aaut", []), g("gecikme-zammi", [])], "2026-11-25");
    expect(l.map((s) => s.ad)).toEqual(["aaut", "gecikme-zammi", "yasal-faiz", "adli-tatil"]);
  });
});

it("a future-only rate is not shown as effective today", () => {
  const t = g("ticari-avans", [{a:"2030-01-01",goster:"01.01.2030",b:"45"}]);
  expect(tabloSatiri(t,"2029-12-31").var).toBe(false);
});

it("2.20: a dated or yearly row key is shown with dates written 01.01.2026, never as 2026-01-01", () => {
  const t = g("aaut-maktu", [{ a: "2026-01-01 – 2026-12-31 · Sulh hukuk mahkemesi", goster: "x", b: "20.000,00 TL" }]);
  const s = tabloSatiri(t, "2026-11-25");
  expect(s.deger).toBe("01.01.2026 – 31.12.2026 · Sulh hukuk mahkemesi 20.000,00 TL");
  expect(s.deger).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  expect(s.parcalar.map((p) => p.ad).join(" ")).not.toMatch(/\d{4}-\d{2}-\d{2}/);
});
