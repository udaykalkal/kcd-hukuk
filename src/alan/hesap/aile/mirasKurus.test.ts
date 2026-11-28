import { describe, expect, it } from "vitest";
import { kurusuDagit } from "./miras";

/** Publish 1.28: shared amounts add up to the whole; no kuruş is lost or invented. */
describe("kurusuDagit", () => {
  it("gives three equal shares of 100 TL the one kuruş left over", () => {
    expect(kurusuDagit(10_000, [{ p: 1, q: 3 }, { p: 1, q: 3 }, { p: 1, q: 3 }])).toEqual([3334, 3333, 3333]);
  });
  it("gives the leftover to the shares that lost the most", () => {
    const d = kurusuDagit(100_001, [{ p: 1, q: 4 }, { p: 3, q: 8 }, { p: 3, q: 8 }]);
    expect(d.reduce((a, b) => a + b, 0)).toBe(100_001);
    expect(d).toEqual([25_000, 37_501, 37_500]);
  });
  it("leaves shares that do not cover the whole as they are", () => {
    expect(kurusuDagit(10_000, [{ p: 1, q: 4 }])).toEqual([2500]);
  });
});
