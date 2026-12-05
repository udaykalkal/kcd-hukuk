import { describe, expect, it } from "vitest";
import { bellekDustu } from "./acik";

describe("device text", () => {
  it("is dropped after 30 days", () => {
    expect(bellekDustu("2026-01-01", "2026-01-31")).toBe(false);
    expect(bellekDustu("2026-01-01", "2026-02-02")).toBe(true);
    expect(bellekDustu("", "2026-11-22")).toBe(false);
  });
});
