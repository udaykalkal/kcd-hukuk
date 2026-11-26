import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./mali.css", import.meta.url), "utf8");
const kural = (secici: string): string => {
  const i = css.indexOf(secici);
  return i < 0 ? "" : css.slice(i, css.indexOf("}", i));
};

describe("Mali tables: the sticky first column", () => {
  it("is opaque in the hover, selected and totals states (a translucent wash let the amounts show through)", () => {
    expect(kural(".mali-ilk {")).toContain("position: sticky");
    expect(kural(".mali-ilk {")).toContain("background: var(--surface)");
    expect(kural(".mali-tablo .grid tbody tr:hover td.mali-ilk")).toContain("color-mix(in srgb, var(--surface)");
    expect(kural('.mali-tablo .grid tbody tr[aria-selected="true"] td.mali-ilk')).toContain("var(--select)");
    expect(kural(".mali-tablo .grid tbody tr.mali-toplam td.mali-ilk")).toContain("var(--fill)");
  });
});

describe("Mali figure groups: equal tiles in one row", () => {
  it("keeps a group's tiles in one equal row from 900 px, two to a row below, and lets a label wrap", () => {
    expect(kural(".mali-grup .rk-kutular {")).toContain("repeat(var(--adet, 1), minmax(0, 1fr))");
    expect(kural(".mali-ozet-sira > .mali-grup")).toContain("var(--adet, 1)");
    const dar = css.slice(css.indexOf("@media (max-width: 899px)"));
    expect(dar.slice(0, dar.indexOf("\n}"))).toContain(".mali-grup .rk-kutular { grid-template-columns: repeat(var(--iki, 1), minmax(0, 1fr)); }");
    expect(kural(".mali-grup .rk-ad")).toContain("white-space: normal");
  });

  it("a group of four or more figures goes two to a row below 1200 px, so no amount is cut with an ellipsis (seen at 1000 px: 159.573,88 TL)", () => {
    const orta = css.slice(css.indexOf("@media (max-width: 1199px)"));
    expect(orta.startsWith("@media (max-width: 1199px)")).toBe(true);
    expect(orta.slice(0, orta.indexOf("\n}"))).toContain(".mali-grup .rk-kutular { grid-template-columns: repeat(var(--dar, 1), minmax(0, 1fr)); }");
    expect(orta.slice(0, orta.indexOf("\n}"))).toContain(".mali .rk-kutular:has(> .rk-kutu:nth-child(4)) { grid-template-columns: repeat(2, minmax(0, 1fr)); }");
    expect(css.indexOf("@media (max-width: 1199px)")).toBeLessThan(css.indexOf("@media (max-width: 899px)"));
  });
});
