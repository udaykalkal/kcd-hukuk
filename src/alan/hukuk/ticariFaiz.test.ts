import { describe, expect, it } from "vitest";
import { ticariTemerrutDonemleri } from "./ticariFaiz";
const donem = (a: string, b: number) => ({ a, b });
const avans = [donem("2025-01-01", 42_000), donem("2025-04-18", 80_000), donem("2025-07-01", 36_000)];
const yasal = [donem("2024-06-01", 24_000), donem("2025-06-15", 40_000)];
describe("3095 m.2 için onaylı yarıyıl oranları", () => {
  it("ignores raw TCMB dates and applies the legal floor, including a change inside a statutory period", () => {
    expect(ticariTemerrutDonemleri("2025-02-01", "2026-01-01", avans, yasal)).toEqual({ oranlar: [donem("2025-02-01", 42_000), donem("2025-07-01", 40_000)] });
  });
  it("requires explicit rows for every relevant half-year and a covered statutory base rate", () => {
    expect(ticariTemerrutDonemleri("2025-06-01", "2025-07-02", avans.slice(0, 2), yasal)).toHaveProperty("hata");
    expect(ticariTemerrutDonemleri("2025-06-01", "2025-07-01", avans, [])).toHaveProperty("hata");
    expect(ticariTemerrutDonemleri("2025-06-01", "2025-07-01", avans.slice(0, 2), yasal)).toHaveProperty("oranlar");
  });
  it("rejects contradictory duplicates and historical periods outside this rule", () => {
    expect(ticariTemerrutDonemleri("2025-01-01", "2025-02-01", [...avans, donem("2025-01-01", 55_000)], yasal)).toHaveProperty("hata");
    expect(ticariTemerrutDonemleri("1999-01-01", "2000-01-01", avans, yasal)).toHaveProperty("hata");
  });
});
