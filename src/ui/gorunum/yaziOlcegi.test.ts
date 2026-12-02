import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const kes = css.indexOf("@media (max-width: 599px)");
const bolumler = { masaustu: css.slice(0, kes), telefon: css.slice(kes, css.indexOf("}", css.indexOf(":root {", kes))) };

function tokenlar(metin: string): [string, string][] {
  return [...metin.matchAll(/--fs-([a-z0-9]+): ([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()] as [string, string]).filter(([, v]) => !v.startsWith("var("));
}
const enAz = (v: string): number => Number(/^clamp\(([0-9.]+)rem,/.exec(v)?.[1] ?? NaN) * 16;
const GOVDE = ["14"];

describe("fluid type scale", () => {
  for (const [ad, metin] of Object.entries(bolumler)) {
    it(`${ad}: every --fs token is a rem clamp() (follows the window and the browser's own text size)`, () => {
      const t = tokenlar(metin);
      // 19-SB-05: callout and 16 merged into the 14 step, so the own sizes are the nine steps 12, 13, 14, title3, 20, 28, large, display, figure (+ paper)
      expect(t.length).toBeGreaterThanOrEqual(9);
      for (const [n, v] of t) {
        expect(v, `--fs-${n}`).toMatch(/^clamp\([0-9.]+rem, calc\([0-9.]+rem \+ [0-9.]+vw\), [0-9.]+rem\)/);
        expect(v, `--fs-${n}`).not.toMatch(/[0-9]px/);
        expect(enAz(v), `--fs-${n} floor`).toBeGreaterThanOrEqual(11);
      }
    });
  }
  it("a phone's secondary line (subheadline) never falls below 12px", () => {
    for (const [n, v] of tokenlar(bolumler.telefon)) if (n === "sub") expect(enAz(v), `--fs-${n}`).toBeGreaterThanOrEqual(12);
  });
  it("body text on a phone never falls below 14px", () => {
    for (const [n, v] of tokenlar(bolumler.telefon)) if (GOVDE.includes(n)) expect(enAz(v), `--fs-${n}`).toBeGreaterThanOrEqual(14);
  });
  it("body text on a computer never falls below 13px", () => {
    for (const [n, v] of tokenlar(bolumler.masaustu)) if (GOVDE.includes(n)) expect(enAz(v), `--fs-${n}`).toBeGreaterThanOrEqual(13);
  });
  it("19-SB-05: one body step: --fs-callout and --fs-16 are aliases of --fs-14 on a computer and on a phone, not sizes of their own", () => {
    for (const [ad, metin] of Object.entries(bolumler)) {
      const hepsi = [...metin.matchAll(/--fs-(callout|16): ([^;]+);/g)];
      expect(hepsi.length, ad).toBeGreaterThanOrEqual(2);
      for (const m of hepsi) expect(m[2]!.trim(), `${ad} --fs-${m[1]}`).toBe("var(--fs-14)");
      expect(tokenlar(metin).map(([n]) => n), ad).not.toContain("callout");
      expect(tokenlar(metin).map(([n]) => n), ad).not.toContain("16");
    }
  });
});
