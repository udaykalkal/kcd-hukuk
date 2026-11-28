import { describe, expect, it } from "vitest";
import { durusmaBenim } from "./sorgular";

describe("a hearing under Benim (N-08)", () => {
  it("is mine when I attend it on a colleague's file, when the file is mine, or when nobody is named", () => {
    expect(durusmaBenim("AY, SK", "BK", "SK")).toBe(true);
    expect(durusmaBenim("AY", "SK", "SK")).toBe(true);
    expect(durusmaBenim("", "", "SK")).toBe(true);
    expect(durusmaBenim("AY", "BK", "SK")).toBe(false);
  });
});
