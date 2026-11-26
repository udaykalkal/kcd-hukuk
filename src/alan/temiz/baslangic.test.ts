import { describe, expect, it } from "vitest";
import { baslangicOku, gunuCoz, VARSAYILAN_BASLANGIC, yeniMi } from "./baslangic";

describe("yeniMi: does a record's own date fall on or after the clean start date", () => {
  it("before is old, the day itself and after are new", () => {
    expect(yeniMi("2026-11-25", "2026-11-26")).toBe(false);
    expect(yeniMi("2026-11-26", "2026-11-26")).toBe(true);
    expect(yeniMi("2026-11-27", "2026-11-26")).toBe(true);
    expect(yeniMi("2027-01-01", "2026-11-26")).toBe(true);
  });
  it("no date or an unreadable date counts as old", () => {
    expect(yeniMi(undefined, "2026-11-26")).toBe(false);
    expect(yeniMi("", "2026-11-26")).toBe(false);
    expect(yeniMi("   ", "2026-11-26")).toBe(false);
    expect(yeniMi("2026-13-40", "2026-11-26")).toBe(false);
    expect(yeniMi("Kasım 2026", "2026-11-26")).toBe(false);
    expect(yeniMi("2026-02-30", "2026-02-01")).toBe(false);
  });
  it("an invalid start date falls back to the default start date", () => {
    expect(yeniMi("2026-11-25", "bozuk")).toBe(false);
    expect(yeniMi("2026-11-26", "bozuk")).toBe(true);
  });
  it("reads Turkish dd.mm.yyyy dates too", () => {
    expect(yeniMi("26.11.2026", "2026-11-26")).toBe(true);
    expect(yeniMi("25.11.2026 23:59", "2026-11-26")).toBe(false);
  });
  it("an instant is judged by its Istanbul day: 21:30 UTC on the 25th is already the 26th in Istanbul", () => {
    expect(yeniMi("2026-11-25T21:30:00Z", "2026-11-26")).toBe(true);
    expect(yeniMi("2026-11-25T20:59:59Z", "2026-11-26")).toBe(false);
    expect(yeniMi("2026-11-26T01:00:00+03:00", "2026-11-26")).toBe(true);
    expect(yeniMi("2026-11-25T23:59:00+03:00", "2026-11-26")).toBe(false);
  });
  it("a date and time with no zone is read as the office's own clock", () => {
    expect(yeniMi("2026-11-26 00:05", "2026-11-26")).toBe(true);
    expect(yeniMi("2026-11-25T23:59", "2026-11-26")).toBe(false);
  });
});

describe("gunuCoz", () => {
  it("gives YYYY-MM-DD or empty", () => {
    expect(gunuCoz("2026-11-26")).toBe("2026-11-26");
    expect(gunuCoz("26.11.2026")).toBe("2026-11-26");
    expect(gunuCoz("2026-11-25T22:00:00Z")).toBe("2026-11-26");
    expect(gunuCoz("x")).toBe("");
    expect(gunuCoz(undefined)).toBe("");
  });
});

describe("baslangicOku: the stored office setting", () => {
  it("defaults to today's publish date when nothing valid is stored", () => {
    expect(VARSAYILAN_BASLANGIC).toBe("2026-11-26");
    expect(baslangicOku(undefined)).toBe("2026-11-26");
    expect(baslangicOku("")).toBe("2026-11-26");
    expect(baslangicOku(42)).toBe("2026-11-26");
    expect(baslangicOku("2026-99-99")).toBe("2026-11-26");
  });
  it("uses a valid stored date", () => {
    expect(baslangicOku("2026-01-01")).toBe("2026-01-01");
  });
});
