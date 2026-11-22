import { describe, expect, it } from "vitest";
import { kurusOku, kurusTopla, liraMetni, type Kurus } from "./para";
import { bugun } from "./tarih";
import { hataMetni } from "./hata";

const k = (n: number) => n as Kurus;

describe("kurusOku", () => {
  it.each([
    [1250.5, 125050],
    [1250, 125000],
    [0.07, 7],
    [-12.3, -1230],
    [0, 0],
    ["1.250,50", 125050],
    ["1250,5", 125050],
    ["1250", 125000],
    ["1.250", 125000],
    ["1.250.000,00 TL", 125000000],
    ["12,30 ₺", 1230],
    ["-12,30", -1230],
  ])("%s → %d kuruş", (girdi, beklenen) => {
    expect(kurusOku(girdi)).toEqual({ ok: true, deger: beklenen });
  });

  it.each([1250.555, "1.250,555", "0,001"])("refuses more than two decimals: %s", (girdi) => {
    expect(kurusOku(girdi)).toEqual({ ok: false, kod: "para_ondalik" });
  });

  it.each(["", "abc", "1,250.50", "12.34", "1.25,00", Number.NaN, Infinity, 1e21])("refuses unreadable input: %s", (girdi) => {
    expect(kurusOku(girdi)).toEqual({ ok: false, kod: "para_gecersiz" });
  });
});

describe("money arithmetic and display", () => {
  it("sums in kuruş without float drift", () => {
    expect(kurusTopla([k(10), k(20)])).toBe(30);
    expect(kurusTopla([])).toBe(0);
  });

  it.each([
    [125050, "1.250,50"],
    [7, "0,07"],
    [-1230, "-12,30"],
    [125000000, "1.250.000,00"],
  ])("liraMetni(%d) = %s", (tutar, metin) => {
    expect(liraMetni(k(tutar))).toBe(metin);
  });
});

describe("bugun", () => {
  it("uses Istanbul time, not the device's", () => {
    expect(bugun(new Date("2026-11-22T21:30:00Z"))).toBe("2026-11-23");
    expect(bugun(new Date("2026-11-22T20:59:00Z"))).toBe("2026-11-22");
  });
});

describe("hataMetni", () => {
  it("fills parameters", () => {
    expect(hataMetni("sutun_yok", { sutun: "DURUM" })).toBe("Tabloda gereken sütun yok: DURUM.");
  });
});
