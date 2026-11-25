import { describe, expect, it } from "vitest";
import { kurusOku, kurusTopla, liraMetni, type Kurus } from "./para";
import { bugun, guncellemeDamgasi, gunMetni, hafta, saatOku, tarihOku, uzunTarih } from "./tarih";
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
    ["250.000,00", 25000000],
    ["12,30 ₺", 1230],
    ["-12,30", -1230],
  ])("%s → %d kuruş", (girdi, beklenen) => {
    expect(kurusOku(girdi)).toEqual({ ok: true, deger: beklenen });
  });

  it.each([1250.555, "1.250,555", "0,001"])("refuses more than two decimals: %s", (girdi) => {
    expect(kurusOku(girdi)).toEqual({ ok: false, kod: "para_ondalik" });
  });

  it.each(["", "abc", "1,250.50", "12.34", "1500.50", "1.25,00", Number.NaN, Infinity, 1e21])("refuses unreadable input: %s", (girdi) => {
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

describe("uzunTarih", () => {
  it("names the Istanbul weekday", () => {
    expect(uzunTarih(new Date("2026-11-22T07:00:00Z"))).toMatch(/22 Kasım 2026/);
    expect(uzunTarih(new Date("2026-11-22T07:00:00Z")).toLocaleLowerCase("tr")).toContain("pazar");
  });
});

describe("hafta", () => {
  it("starts on Monday and marks today", () => {
    const gunler = hafta(new Date("2026-11-22T07:00:00Z"));
    expect(gunler.map((g) => g.iso)).toEqual([
      "2026-11-16",
      "2026-11-17",
      "2026-11-18",
      "2026-11-19",
      "2026-11-20",
      "2026-11-21",
      "2026-11-22",
    ]);
    expect(gunler[6]?.bugunMu).toBe(true);
    expect(gunler[5]?.haftaSonu).toBe(true);
  });
});

describe("gunMetni", () => {
  it("writes an ISO day the way the lawyer reads it and leaves anything else alone", () => {
    expect(gunMetni("2026-11-24")).toBe("24.11.2026");
    expect(gunMetni("2026-11-24T10:00:00")).toBe("24.11.2026");
    expect(gunMetni("24.11.2026")).toBe("24.11.2026");
    expect(gunMetni("")).toBe("");
  });
});

describe("tarihOku", () => {
  it("reads a serial, a Turkish date, and refuses an impossible day", () => {
    expect(tarihOku(2)).toEqual({ ok: true, deger: "1900-01-01" });
    expect(tarihOku("22.11.2026")).toEqual({ ok: true, deger: "2026-11-22" });
    expect(tarihOku("5.3.2026")).toEqual({ ok: true, deger: "2026-03-05" });
    expect(tarihOku("2026-03-05")).toEqual({ ok: true, deger: "2026-03-05" });
    expect(tarihOku("22/11/26")).toEqual({ ok: true, deger: "2026-11-22" });
    expect(tarihOku("22.11.70")).toEqual({ ok: true, deger: "1970-11-22" });
    expect(tarihOku("31.02.2026").ok).toBe(false);
  });
});

describe("SON GÜNCELLEME", () => {
  it("writes the Istanbul stamp with the short name", () => {
    expect(guncellemeDamgasi(new Date("2026-11-14T07:42:00Z"), "DA1")).toBe("14.11.2026 10:42 · DA1");
  });
});

describe("saatOku", () => {
  it("reads a fraction and clock text", () => {
    expect(saatOku(0.5)).toEqual({ ok: true, deger: "12:00" });
    expect(saatOku(30 / 86_400)).toEqual({ ok: true, deger: "00:00" });
    expect(saatOku("00:00:30")).toEqual({ ok: true, deger: "00:00" });
    expect(saatOku("9:05")).toEqual({ ok: true, deger: "09:05" });
    expect(saatOku("24:00").ok).toBe(false);
  });
});

describe("hataMetni", () => {
  it("fills parameters", () => {
    expect(hataMetni("sutun_yok", { sutun: "DURUM" })).toBe("Tabloda gereken sütun yok: DURUM.");
  });
});
