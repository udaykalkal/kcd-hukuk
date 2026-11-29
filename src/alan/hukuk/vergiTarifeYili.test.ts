import { expect, it } from "vitest";
import { tarifeDegeri } from "./vergiTarifeYili";
it("never fills a missing annual bracket from another year or a legacy cell", () => {
  const rows = [{a:"1. dilim", b:"old"}, {a:"2026 · 1. dilim", b:"190000"}, {a:"2. dilim", b:"old"}];
  expect(tarifeDegeri(rows, "2026", "1. dilim")).toBe("190000");
  expect(tarifeDegeri(rows, "2025", "1. dilim")).toBeUndefined();
  expect(tarifeDegeri(rows, "2026", "2. dilim")).toBeUndefined();
  expect(tarifeDegeri(rows, "", "1. dilim")).toBeUndefined();
});
