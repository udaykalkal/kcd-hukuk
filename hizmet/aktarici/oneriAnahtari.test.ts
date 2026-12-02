import { describe, expect, it } from "vitest";
// @ts-expect-error: the relay's own module, plain JavaScript without types
import { oneriAnahtari as rolede } from "./resmiOran.mjs";
import { oneriAnahtari as sayfada } from "../../src/servis/resmiOran";
import ornekler from "./ornekler/oneriAnahtarlari.json";

/** 20-S-03: the relay's rejection store and the page must name a proposal the same way (shared samples, written by hand). */
describe("the page and the relay name a proposal the same way", () => {
  it.each(ornekler.ornekler.map((o) => [o.ad, o] as const))("%s", (_ad, o) => {
    expect(rolede(o.oneri)).toBe(o.anahtar);
    expect(sayfada(o.oneri as never)).toBe(o.anahtar);
  });
  it("another day or another figure is another key", () => {
    const [a] = ornekler.ornekler;
    expect(rolede({ ...a.oneri, b: 38 })).not.toBe(rolede(a.oneri));
    expect(rolede({ ...a.oneri, a: "2026-07-02" })).not.toBe(rolede(a.oneri));
  });
});
