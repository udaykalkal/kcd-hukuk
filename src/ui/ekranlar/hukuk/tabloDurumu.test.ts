import { describe, expect, it } from "vitest";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { RESMI_TABLOLAR } from "../../../alan/hukuk/sorgular";
import { gerekenTanimlar, tabloDurumu } from "./tabloDurumu";

const tanim = (ad: string) => RESMI_TABLOLAR.find((t) => t.ad === ad)!;
const gorunum = (ad: string, satirlar: TabloGorunumu["satirlar"], elle: TabloGorunumu["elle"] = null): TabloGorunumu => ({
  tanim: tanim(ad),
  durum: satirlar.length ? "Kayıtlı" : "Değer yok",
  satirlar,
  elle,
  gecmis: [],
  bozuk: false,
});

describe("tabloDurumu", () => {
  it("every calculator names the table it reads", () => {
    expect(gerekenTanimlar("aaut").map((t) => t.ad)).toEqual(["aaut"]);
    expect(gerekenTanimlar("gecikme", "VUK").map((t) => t.ad)).toEqual(["gecikme-zammi"]);
    expect(gerekenTanimlar("faiz", "ticari").map((t) => t.ad)).toEqual(["ticari-avans"]);
    expect(gerekenTanimlar("faiz", "ttk").map((t) => t.ad)).toEqual(["ttk-1530"]);
    expect(gerekenTanimlar("faiz", "elle")).toEqual([]);
    expect(gerekenTanimlar("faiz", "").map((t) => t.ad)).toEqual(["yasal-faiz"]);
    expect(gerekenTanimlar("asgari").map((t) => t.ad)).toEqual(["asgari-ucret", "kidem-tavani"]);
  });

  it("a missing table is named and the calculation is not ready", () => {
    const d = tabloDurumu("aaut", "", {}, null, "2026-11-25");
    expect(d.hazir).toBe(false);
    expect(d.eksik).toEqual(["AAÜT"]);
    expect(d.tablolar[0]?.satir).toBe("AAÜT 2026 girilmedi");
  });

  it("half a table is still missing", () => {
    expect(tabloDurumu("aaut", "", { aautMaktu: "1,00" }, null, "2026-11-25").hazir).toBe(false);
  });

  it("a rate table shows its year and the day of the row in force today", () => {
    const g = [
      gorunum("yasal-faiz", [
        { a: "2025-01-01", goster: "01.01.2025", b: "x" },
        { a: "2026-01-01", goster: "01.01.2026", b: "y" },
        { a: "2027-01-01", goster: "01.01.2027", b: "z" },
      ]),
    ];
    const t = { yasalSatirlar: [{ gun: "01.01.2026", oran: "y" }] };
    const d = tabloDurumu("faiz", "yasal", t, g, "2026-11-25");
    expect(d.hazir).toBe(true);
    expect(d.tablolar[0]?.satir).toBe("Yasal faiz 2026 · yürürlük 01.01.2026");
  });

  it("a parameter table shows the day it was marked current, or says it was not", () => {
    const t = { aautMaktu: "a", aautOran: "b" };
    const satirlar = [{ a: "Maktu asgari ücret", goster: "Maktu asgari ücret", b: "a" }];
    const isaretli = tabloDurumu("aaut", "", t, [gorunum("aaut", satirlar, { kim: "AY", z: "24.11.2026 10:00 · AY" })], "2026-11-25");
    expect(isaretli.tablolar[0]?.satir).toBe("AAÜT · güncel olarak işaretli 24.11.2026");
    expect(isaretli.tablolar[0]?.tarihsiz).toBe(false);
    const degil = tabloDurumu("aaut", "", t, [gorunum("aaut", satirlar)], "2026-11-25");
    expect(degil.tablolar[0]?.satir).toBe("AAÜT girildi · güncel olarak işaretlenmedi");
    expect(degil.hazir).toBe(true);
  });

  it("not connected: a typed value counts and says there is no day", () => {
    const d = tabloDurumu("aaut", "", { aautMaktu: "x", aautOran: "y" }, null, "2026-11-25");
    expect(d.hazir).toBe(true);
    expect(d.tablolar[0]?.satir).toBe("AAÜT girildi");
  });

  it("the kıdem tavanı is shown only when it is entered and never blocks", () => {
    const d = tabloDurumu("asgari", "", { asgariBrut: "x" }, null, "2026-11-25");
    expect(d.hazir).toBe(true);
    expect(d.tablolar.map((t) => t.ad)).toEqual(["asgari-ucret"]);
  });
});
