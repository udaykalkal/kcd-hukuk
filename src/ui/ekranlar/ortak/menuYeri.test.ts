import { describe, expect, it } from "vitest";
import { menuYeri } from "./menuYeri";

/** Publish 1.13: a menu never opens past the edge of the screen. */
const ekran = { en: 1000, boy: 700 };
const dugme = (left: number, top: number) => ({ left, right: left + 40, top, bottom: top + 32 });

describe("menuYeri", () => {
  it("opens below the button, aligned to its right edge, when there is room", () => {
    expect(menuYeri(dugme(600, 100), { en: 220, boy: 200 }, ekran)).toEqual({ top: 136, right: 360 });
  });
  it("opens above when there is no room below", () => {
    expect(menuYeri(dugme(600, 640), { en: 220, boy: 200 }, ekran)).toEqual({ top: 436, right: 360 });
  });
  it("stays on screen when it fits neither below nor above", () => {
    expect(menuYeri(dugme(600, 300), { en: 220, boy: 500 }, ekran)).toEqual({ top: 192, right: 360 });
    expect(menuYeri(dugme(600, 300), { en: 220, boy: 900 }, ekran).top).toBe(8);
  });
  it("never crosses the left edge", () => {
    expect(menuYeri(dugme(10, 100), { en: 220, boy: 100 }, ekran).right).toBe(1000 - 220 - 8);
  });
});
