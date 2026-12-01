import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./mali.css", import.meta.url), "utf8");

describe("19-UB-04: Mali charts read calmly", () => {
  it("the comparison year is one grey, the same in light and dark (not the red/orange 'previous' token)", () => {
    const m = /--grafik-karsilastirma:\s*([^;]+);/.exec(css);
    expect(m).not.toBeNull();
    const renk = (m?.[1] ?? "").trim();
    expect(renk).not.toContain("light-dark"); // one value for both schemes
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(renk.slice(i, i + 2), 16));
    expect(Math.max(r ?? 0, g ?? 0, b ?? 0) - Math.min(r ?? 0, g ?? 0, b ?? 0)).toBeLessThanOrEqual(12); // a grey: no hue
    expect(css).toContain(".cb-onceki { fill: var(--grafik-karsilastirma); }");
    expect(css).toContain("span.cb-anahtar.cb-onceki { background: var(--grafik-karsilastirma); }");
    expect(css).not.toMatch(/\.cb-[a-z]*onceki[^}]*--grafik-onceki/);
  });

  it("the figures are flat on the card: no grey box of their own, a hairline between them", () => {
    expect(css).toMatch(/\.mali \.rk-kutu \{[^}]*background: none/);
    expect(css).toMatch(/\.mali \.rk-kutu \+ \.rk-kutu \{[^}]*border-left: 1px solid var\(--line\)/);
  });
});
