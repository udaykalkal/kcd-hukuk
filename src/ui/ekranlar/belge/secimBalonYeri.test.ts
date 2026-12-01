import { describe, expect, it } from "vitest";
import { balonYeri } from "./secimBalonYeri";

const dik = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });

/** The paper (A4-like) inside the page's column; the bubble hangs under the selected words, inside the paper. */
describe("the selection bubble stays inside the paper (18-B-02)", () => {
  const icinde = (k: { left: number; width: number }, kagit: { left: number; right: number }, sarmaSol: number) =>
    k.left >= kagit.left - sarmaSol && k.left + k.width <= kagit.right - sarmaSol;

  it("at 1280: words at the paper's left edge do not push the bubble out on the left", () => {
    const sarma = dik(100, 80, 1180, 900);
    const kagit = dik(260, 80, 1020, 900);
    const yer = balonYeri(dik(262, 300, 330, 320), sarma, kagit)!;
    expect(icinde(yer, kagit, sarma.left)).toBe(true);
    expect(yer.top).toBe(320 - 80 + 8);
    expect(yer.width).toBeLessThanOrEqual(520);
  });

  it("at 1280: words at the paper's right edge pull the bubble back so it ends inside the paper", () => {
    const sarma = dik(100, 80, 1180, 900);
    const kagit = dik(260, 80, 1020, 900);
    const yer = balonYeri(dik(980, 300, 1015, 320), sarma, kagit)!;
    expect(icinde(yer, kagit, sarma.left)).toBe(true);
  });

  it("at 390: the bubble is as wide as the paper allows and never wider", () => {
    const sarma = dik(0, 60, 390, 800);
    const kagit = dik(8, 60, 382, 800);
    const yer = balonYeri(dik(20, 200, 120, 220), sarma, kagit)!;
    expect(yer.width).toBeLessThanOrEqual(382 - 8);
    expect(icinde(yer, kagit, sarma.left)).toBe(true);
  });

  it("without a layout (every rectangle empty) it gives no place and the style sheet's own width applies", () => {
    expect(balonYeri(dik(0, 0, 0, 0), dik(0, 0, 0, 0), dik(0, 0, 0, 0))).toBeNull();
  });
});
