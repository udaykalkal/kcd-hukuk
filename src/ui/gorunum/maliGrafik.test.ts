import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./mali.css", import.meta.url), "utf8");

describe("19-UB-04: Mali charts read calmly", () => {
  it("the comparison year is the page's grey (not the red/orange 'previous' token), a grey in light and in dark", () => {
    const m = /--grafik-karsilastirma:\s*([^;]+);/.exec(css);
    expect(m).not.toBeNull();
    const renk = (m?.[1] ?? "").trim();
    expect(renk).toBe("var(--ink-3)"); // the page's own grey text colour: grey in both schemes, no hue, no red
    expect(renk).not.toContain("onceki");
    expect(css).toContain(".cb-onceki { fill: var(--grafik-karsilastirma); }");
    expect(css).toContain("span.cb-anahtar.cb-onceki { background: var(--grafik-karsilastirma); }");
    expect(css).not.toMatch(/\.cb-[a-z]*onceki[^}]*--grafik-onceki/);
  });

  it("the figures are flat on the card: no grey box of their own, a hairline between them", () => {
    expect(css).toMatch(/\.mali \.rk-kutu \{[^}]*background: none/);
    expect(css).toMatch(/\.mali \.rk-kutu \+ \.rk-kutu \{[^}]*border-left: 1px solid var\(--line\)/);
  });
});
