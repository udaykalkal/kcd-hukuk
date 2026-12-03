import { describe, expect, it } from "vitest";
import { kisaTutar, yilinAylari, yukseklikOrani, izgaraDegerleri, yilBasiKarsilastirma } from "./yilGrafik";

const satir = (ay: string, t: number, m: number) => ({ ay, tahsilat: { TRY: t }, masraf: m });

describe("yilGrafik: the year so far by month", () => {
  it("runs from January to the current month, a month with no row is a zero month, future months are not drawn", () => {
    const r = yilinAylari([satir("2026-03", 120000, 5000), satir("2026-11", 90000, 0)], "2026-12-03");
    expect(r.map((a) => a.ay)).toEqual(["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(r[2]).toMatchObject({ tahsilat: 120000, masraf: 5000, bos: false, simdiki: false });
    expect(r[0]).toMatchObject({ tahsilat: 0, masraf: 0, bos: true });
    expect(r[11]).toMatchObject({ simdiki: true, bos: true });
  });
  it("stops at the current month in the middle of the year", () => {
    const r = yilinAylari([satir("2026-05", 1, 0), satir("2026-09", 7, 0)], "2026-06-15");
    expect(r.map((a) => a.ay.slice(5))).toEqual(["01", "02", "03", "04", "05", "06"]);
  });
  it("ignores rows of other years", () => {
    const r = yilinAylari([satir("2025-12", 99, 99)], "2026-02-01");
    expect(r).toHaveLength(2);
    expect(r.every((a) => a.bos)).toBe(true);
  });
});

describe("yilGrafik: short amounts and the scale", () => {
  it("shortens kuruş to Mn / B in Turkish", () => {
    expect(kisaTutar(120000000)).toBe("1,2 Mn");
    expect(kisaTutar(300000000)).toBe("3 Mn");
    expect(kisaTutar(85000000)).toBe("850 B");
    expect(kisaTutar(1250000)).toBe("12,5 B");
    expect(kisaTutar(50000)).toBe("500");
    expect(kisaTutar(0)).toBe("0");
  });
  it("the grid is three lines up to a round top value, and a bar height is its share of it", () => {
    expect(izgaraDegerleri(98000000)).toEqual([100000000, 50000000, 0]);
    expect(izgaraDegerleri(0)).toEqual([100000, 50000, 0]);
    expect(yukseklikOrani(25000000, 100000000)).toBe(0.25);
    expect(yukseklikOrani(0, 100000000)).toBe(0);
  });
});

const eski = (ay: string, t: number, m: number, o: number) => ({ ay, tahsilat: { TRY: t }, masraf: m, onceki: { tahsilat: { TRY: o }, masraf: 0 } });

describe("yilGrafik: this year against the same months of last year", () => {
  it("each month carries last year's same month and the change in whole percent; a month last year had nothing shows null, not zero", () => {
    const r = yilinAylari([eski("2026-01", 120, 0, 100), eski("2026-02", 50, 0, 100), eski("2026-03", 70, 0, 0)], "2026-04-10");
    expect(r[0]).toMatchObject({ onceki: 100, degisim: 20 });
    expect(r[1]).toMatchObject({ onceki: 100, degisim: -50 });
    expect(r[2]).toMatchObject({ onceki: null, degisim: null });
    expect(r[3]).toMatchObject({ onceki: null, degisim: null }); // April has no row at all
  });
  it("the year to date is the sum of the months drawn (January to the current month) against the same months of last year, nothing of the months to come", () => {
    const rows = [eski("2026-01", 100, 0, 80), eski("2026-02", 200, 0, 100), eski("2026-03", 300, 0, 400), eski("2026-04", 999, 0, 999)];
    const k = yilBasiKarsilastirma(yilinAylari(rows, "2026-03-05"));
    expect(k).toEqual({ bu: 600, onceki: 580, yuzde: 3 });
    expect(yilBasiKarsilastirma(yilinAylari([eski("2026-01", 10, 0, 0)], "2026-02-01"))).toEqual({ bu: 10, onceki: 0, yuzde: null });
  });
  it("across the year boundary: in January the new year has one month, its last-year side is December's year before, not the old year's total", () => {
    const rows = [eski("2027-01", 50, 0, 40), { ay: "2026-12", tahsilat: { TRY: 7000 }, masraf: 0, onceki: { tahsilat: { TRY: 1 }, masraf: 0 } }];
    const r = yilinAylari(rows, "2027-01-04");
    expect(r).toHaveLength(1);
    expect(yilBasiKarsilastirma(r)).toEqual({ bu: 50, onceki: 40, yuzde: 25 });
  });
});
