import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./mali.css", import.meta.url), "utf8");
const kural = (secici: string): string => {
  const i = css.indexOf(secici);
  return i < 0 ? "" : css.slice(i, css.indexOf("}", i));
};

describe("Mali tables: the sticky first column", () => {
  it("is opaque in the hover, selected and totals states (a translucent wash let the amounts show through) and has an edge", () => {
    expect(kural(".mali-ilk {")).toContain("position: sticky");
    expect(kural(".mali-ilk {")).toContain("background: var(--surface)");
    expect(kural(".mali-tablo .grid tbody tr:hover td.mali-ilk")).toContain("color-mix(in srgb, var(--surface)");
    expect(kural('.mali-tablo .grid tbody tr[aria-selected="true"] td.mali-ilk')).toContain("var(--select)");
    expect(kural(".mali-tablo .grid tbody tr.mali-toplam td.mali-ilk")).toContain("var(--raised)");
    expect(kural(".mali-tablo .grid td.mali-ilk, .mali-tablo .grid th.mali-ilk")).toContain("box-shadow");
  });
});
