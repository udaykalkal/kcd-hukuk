import { describe, expect, it } from "vitest";
import {oneriSatirlari} from "./resmiOran";
import type {TabloGorunumu} from "./resmiGirdi";
import { donemUcreti, aylikUcretler } from "./resmiGirdi";
const t: TabloGorunumu = {
  tanim: { ad: "asgari-ucret", baslik: "Asgari ücret", tur: "parametre" },
  satirlar: [{ a: "Brüt asgari ücret", b: "99,00", goster: "" }],
  elle: null,
  gecmis: [],
  bozuk: false,
  durum: "Kayıtlı",
};
const row = (a: string, b: string) => ({ a, b, goster: a });
describe("onaylı asgari ücret dönemleri", () => {
  it("preserves legacy rows and never fills a gap or overlaps effective periods", () => {
    const first = row("2030-01-01 – 2030-06-30", "100,00"),
      second = row("2030-07-01 – 2030-12-31", "150,00");
    expect(donemUcreti(t.satirlar, "2020-01-01")).toBe("99,00");
    const rows = [...t.satirlar, first, second];
    expect(donemUcreti(rows, "2030-06-30")).toBe("100,00");
    expect(donemUcreti(rows, "2030-07-01")).toBe("150,00");
    expect(donemUcreti(rows, "2031-01-01")).toBeUndefined();
    expect(aylikUcretler(rows, "2030")).toEqual([...Array(6).fill("100,00"), ...Array(6).fill("150,00")]);
    expect(aylikUcretler([first], "2030")).toBeNull();
  });
  it("a revised period needs approval even with the same amount", () => {
    const o = {
      tablo: "asgari-ucret",
      a: "2030-01-01",
      bitis: "2030-06-30",
      b: 100,
      kaynak: "ÇSGB",
      alinti: "ASGARİ ÜCRET · 100,00",
    };
    const g = { ...t, satirlar: [row("2030-01-01 – 2030-12-31", "100,00")] };
    const s = oneriSatirlari([o], [g], new Set());
    expect(s[0]?.girdi).toMatchObject({ eskiA: "2030-01-01 – 2030-12-31", beklenenB: "100,00" });
    expect(oneriSatirlari([{ ...o, bitis: "2030-12-31" }], [g], new Set())).toHaveLength(0);
  });
});
