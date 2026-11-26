import { describe, expect, it } from "vitest";
import { beklemeSuresi } from "./bekleme";

describe("back-off", () => {
  it("doubles from 2 seconds to a minute", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 20].map((n) => beklemeSuresi(n))).toEqual([2, 4, 8, 16, 32, 60, 60, 60]);
  });
  it("takes the service's own number when it gives one, rounded up", () => {
    expect(beklemeSuresi(1, 40)).toBe(40);
    expect(beklemeSuresi(3, 1.2)).toBe(2);
    expect(beklemeSuresi(3, 0)).toBe(8);
    expect(beklemeSuresi(3, Number.NaN)).toBe(8);
  });
});
