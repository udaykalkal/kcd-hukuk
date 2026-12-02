import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const kes = css.indexOf("@media (max-width: 599px)");
const bolumler = { masaustu: css.slice(0, kes), telefon: css.slice(kes, css.indexOf("}", css.indexOf(":root {", kes))) };

function tokenlar(metin: string): [string, string][] {
  return [...metin.matchAll(/--fs-([a-z0-9]+): ([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()] as [string, string]).filter(([, v]) => !v.startsWith("var("));
}
const enAz = (v: string): number => Number(/^([0-9.]+)rem$/.exec(v)?.[1] ?? /^clamp\(([0-9.]+)rem,/.exec(v)?.[1] ?? NaN) * 16;
const GOVDE = ["14"];

/** The ladder of release 2.21 (page title 30, record 26, section 15, body 14, small 13, meta 12.5 and 12), in rem. */
describe("type ladder", () => {
  for (const [ad, metin] of Object.entries(bolumler)) {
    it(`${ad}: every own --fs token is in rem (the browser's own text size stays in charge), none below 11`, () => {
      const t = tokenlar(metin);
      expect(t.length).toBeGreaterThanOrEqual(8);
      for (const [n, v] of t) {
        expect(v, `--fs-${n}`).toMatch(/^[0-9.]+rem$|^clamp\([0-9.]+rem, calc\([0-9.]+rem \+ [0-9.]+vw\), [0-9.]+rem\)/);
        expect(enAz(v), `--fs-${n} floor`).toBeGreaterThanOrEqual(11);
      }
    });
  }
  it("a phone's secondary line (meta) never falls below 12px", () => {
    for (const [n, v] of tokenlar(bolumler.telefon)) if (n === "sub") expect(enAz(v), `--fs-${n}`).toBeGreaterThanOrEqual(12);
  });
  it("body text on a phone never falls below 14px and on a computer is 14px", () => {
    for (const [n, v] of tokenlar(bolumler.telefon)) if (GOVDE.includes(n)) expect(enAz(v), `--fs-${n}`).toBeGreaterThanOrEqual(14);
    for (const [n, v] of tokenlar(bolumler.masaustu)) if (GOVDE.includes(n)) expect(enAz(v), `--fs-${n}`).toBe(14);
  });
  it("the desktop steps are the agreed ones: 12, 12.5, 13, 14, 15, 17, 26, 30", () => {
    const px = Object.fromEntries(tokenlar(bolumler.masaustu).map(([n, v]) => [n, enAz(v)]));
    expect([px["12"], px["sub"], px["13"], px["14"], px["16"], px["title3"], px["28"], px["large"]]).toEqual([12, 12.5, 13, 14, 15, 17, 26, 30]);
  });
  it("--fs-16 (a section or card title) is no longer the body size, on a computer and on a phone", () => {
    for (const [ad, metin] of Object.entries(bolumler)) {
      const p = Object.fromEntries(tokenlar(metin).map(([n, v]) => [n, enAz(v)]));
      expect(p["16"], ad).toBeGreaterThan(p["14"] as number);
    }
  });
  it("--fs-callout is an alias of the body step", () => {
    for (const [ad, metin] of Object.entries(bolumler)) {
      for (const m of metin.matchAll(/--fs-callout: ([^;]+);/g)) expect(m[1]!.trim(), ad).toBe("var(--fs-14)");
    }
  });
  it("four real weights: 400, 550, 600, 700", () => {
    for (const [w, d] of [["400", "400"], ["550", "550"], ["600", "600"], ["700", "700"]]) expect(css).toMatch(new RegExp(`--w-${w}: ${d};`));
  });
});
