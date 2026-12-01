import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const kes = css.indexOf("@media (max-width: 599px)");
const bolumler = { masaustu: css.slice(0, kes), telefon: css.slice(kes, css.indexOf("}", css.indexOf(":root {", kes))) };

function tokenlar(metin: string): [string, string][] {
  return [...metin.matchAll(/--fs-([a-z0-9]+): ([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()] as [string, string]).filter(([, v]) => !v.startsWith("var("));
}
const enAz = (v: string): number => Number(/^clamp\(([0-9.]+)rem,/.exec(v)?.[1] ?? NaN) * 16;
const GOVDE = ["14", "callout", "16"];

describe("fluid type scale", () => {
  for (const [ad, metin] of Object.entries(bolumler)) {
    it(`${ad}: every --fs token is a rem clamp() (follows the window and the browser's own text size)`, () => {
      const t = tokenlar(metin);
      // 19-DS-11: the near-equal sizes (11/12, sub/13, callout/14, 16/14) are aliases now, so fewer own sizes remain
      expect(t.length).toBeGreaterThanOrEqual(8);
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
    for (const [n, v] of tokenlar(bolumler.masaustu)) if (["14", "callout", "16"].includes(n)) expect(enAz(v), `--fs-${n}`).toBeGreaterThanOrEqual(13);
  });
});
