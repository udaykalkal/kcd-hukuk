import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The two series of the month chart (this year in Deniz, the year before in amber) are checked here, in the light and in the dark
 * theme: each against the page it sits on (WCAG contrast of a graphic, at least 3:1) and against each other as a person with
 * red-green or blue-yellow colour blindness sees them (CIE76 distance after the Machado simulation, at least 30).
 */
const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

function blok(baslangic: string): string {
  const i = css.indexOf(baslangic);
  expect(i).toBeGreaterThanOrEqual(0);
  return css.slice(i, css.indexOf("\n}", i));
}
const deger = (b: string, ad: string): string => {
  const m = new RegExp(`${ad}:\\s*(#[0-9A-Fa-f]{6})`).exec(b);
  expect(m, `${ad} in the block`).not.toBeNull();
  return m?.[1] ?? "";
};

type V3 = [number, number, number];
const rgb = (h: string): V3 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as V3;
const dogrusal = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const parlaklik = ([r, g, b]: V3): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const karsit = (a: string, b: string): number => {
  const la = parlaklik(rgb(a).map(dogrusal) as V3);
  const lb = parlaklik(rgb(b).map(dogrusal) as V3);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
const MACHADO: Record<string, number[][]> = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const goruntu = (h: string, k: string): V3 => {
  const l = rgb(h).map(dogrusal);
  if (k === "normal") return l as V3;
  const m = MACHADO[k] as number[][];
  return [0, 1, 2].map((i) => Math.min(1, Math.max(0, (m[i] as number[]).reduce((t, x, j) => t + x * (l[j] as number), 0)))) as V3;
};
const lab = ([r, g, b]: V3): V3 => {
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
};
const uzaklik = (a: string, b: string, k: string): number => {
  const p = lab(goruntu(a, k));
  const q = lab(goruntu(b, k));
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

describe("the month chart's colours", () => {
  const temalar = [
    { ad: "light", b: blok(":root {") },
    { ad: "dark (system)", b: blok("@media (prefers-color-scheme: dark)") },
    { ad: "dark (chosen)", b: blok(':root[data-theme="dark"] {') },
  ];
  for (const { ad, b } of temalar) {
    it(`${ad}: both series are readable on the card and tell apart under every kind of colour blindness`, () => {
      const bu = deger(b, "--ton-deniz");
      const onceki = deger(b, "--grafik-onceki");
      const yuzey = deger(b, "--surface");
      expect(karsit(bu, yuzey)).toBeGreaterThanOrEqual(3);
      expect(karsit(onceki, yuzey)).toBeGreaterThanOrEqual(3);
      for (const k of ["normal", "protan", "deutan", "tritan"]) expect(uzaklik(bu, onceki, k), k).toBeGreaterThanOrEqual(30);
    });
  }
  it("the dark theme chosen by hand and the one the system asks for use the same amber", () => {
    expect(deger(temalar[1]?.b ?? "", "--grafik-onceki")).toBe(deger(temalar[2]?.b ?? "", "--grafik-onceki"));
  });
});
