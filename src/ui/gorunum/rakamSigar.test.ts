import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./liste.css", import.meta.url), "utf8");

describe("a money figure is never cut off", () => {
  it("the tile is a size container and the figure shrinks to fit it instead of showing an ellipsis", () => {
    expect(css).toMatch(/\.rk-kutu \{[^}]*container-type: inline-size/);
    expect(css).toMatch(/\.rk-deger \{[^}]*font-size: min\(var\(--fs-figure\), 12cqw\)/);
    expect(css).not.toMatch(/\.rk-deger \{[^}]*text-overflow: ellipsis/);
  });
});
