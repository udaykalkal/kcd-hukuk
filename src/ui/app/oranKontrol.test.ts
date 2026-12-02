import { afterEach, describe, expect, it } from "vitest";
import { bekleyenOku, oranTamiOku, oranTamiYaz } from "./oranKontrol";

afterEach(() => oranTamiYaz(null));

describe("bekleyenOku: the relay's own number", () => {
  it("is the number the relay counted (without past periods, rejected or decided ones); the page does not recount raw lists", () => {
    expect(bekleyenOku({ bekleyen: 13, oneriler: Array.from({ length: 12 }, (_, i) => ({ i })), adaylar: [{ a: 1 }] })).toBe(13);
    expect(bekleyenOku({ bekleyen: 4 })).toBe(4);
    expect(bekleyenOku({})).toBeUndefined();
  });
  it("the whole status is kept once, for every place that shows a proposal", () => {
    expect(oranTamiOku()).toBeNull();
  });
});
