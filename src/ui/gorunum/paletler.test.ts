import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The palettes in tokens.css (four of Apple's colours, and Pudra), resolved for the light and for the dark scheme: every text colour keeps 4.5:1 on the
 * canvas, the surface and (for the tones) its own wash; the filled-button text keeps 4.5:1 on the accent; the chart's second
 * series keeps 3:1 and stays apart from the accent for a person with red-green or blue-yellow colour blindness.
 */
const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

const blok = (baslangic: string): string => {
  const i = css.indexOf(baslangic);
  expect(i, baslangic).toBeGreaterThanOrEqual(0);
  return css.slice(i, css.indexOf("\n}", i));
};
const ORTAK = blok(":root {");
/** The hover tint of the secondary button as tokens.css writes it (`--tint-hover: color-mix(… N%, transparent)`). */
const TINT_HOVER = Number(/--tint-hover:\s*color-mix\(in srgb, var\(--accent-fill\) (\d+)%/.exec(css)?.[1]) / 100;
const PALETLER = ["klasik", "grafit", "lagun", "zumrut", "alacakaranlik", "pudra"] as const;
const baslik = (ad: string): string => (ad === "klasik" ? ':root[data-palet="klasik"], [data-palet="klasik"]:not(:root), :root {' : `:root[data-palet="${ad}"], [data-palet="${ad}"]:not(:root) {`);

type V3 = [number, number, number];
const rgb = (h: string): V3 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as V3;
const hex = (v: V3): string => `#${v.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")}`;
const dogrusal = (c: number): number => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const parlaklik = (v: V3): number => 0.2126 * dogrusal(v[0]) + 0.7152 * dogrusal(v[1]) + 0.0722 * dogrusal(v[2]);
const karsit = (a: string, b: string): number => {
  const [la, lb] = [parlaklik(rgb(a)), parlaklik(rgb(b))];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
const karisim = (on: string, arka: string, oran: number): string => hex(rgb(on).map((x, i) => x * oran + (rgb(arka)[i] as number) * (1 - oran)) as V3);

/** The two values of `--ad: light-dark(#a, #b)` in a block; a plain hex gives the same value twice. */
function cift(b: string, ad: string): [string, string] {
  const m = new RegExp(`${ad}:\\s*(?:light-dark\\((#[0-9A-Fa-f]{6}),\\s*(#[0-9A-Fa-f]{6})\\)|(#[0-9A-Fa-f]{6}))`).exec(b);
  expect(m, `${ad} in the block`).not.toBeNull();
  return m?.[3] ? [m[3], m[3]] : [m?.[1] ?? "", m?.[2] ?? ""];
}

describe.each(PALETLER)("palette %s", (ad) => {
  const blk = blok(baslik(ad));
  describe.each([["light", 0], ["dark", 1]] as const)("%s", (_mod, k) => {
    const al = (b: string, n: string): string => cift(b, n)[k];
    const canvas = al(ORTAK, "--canvas");
    const yuzey = al(ORTAK, "--surface");
    const yazilar: [string, string][] = [
      ["--ink", al(ORTAK, "--ink")], ["--ink-2", al(ORTAK, "--ink-2")], ["--ink-3", al(ORTAK, "--ink-3")],
      ["--good", al(ORTAK, "--good")], ["--warn", al(ORTAK, "--warn")], ["--bad", al(ORTAK, "--bad")],
      ["--accent", al(blk, "--accent")],
      ...(["deniz", "kiremit", "kum", "gok", "gul"] as const).map((t): [string, string] => [`--ton-${t}`, al(blk, `--ton-${t}`)]),
      ["--ton-yaprak", al(ORTAK, "--ton-yaprak")], ["--ton-tas", al(ORTAK, "--ton-tas")],
    ];

    it("keeps every text colour at 4.5:1 on the canvas and the surface", () => {
      for (const [n, c] of yazilar) {
        expect(karsit(c, canvas), `${n} on canvas`).toBeGreaterThanOrEqual(4.5);
        expect(karsit(c, yuzey), `${n} on surface`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("keeps a tone readable on its own wash (a chip, the list capsule of liste.css)", () => {
      const doldur: [string, string, string][] = [
        ["--good", al(ORTAK, "--good"), al(ORTAK, "--good-fill")],
        ...(["deniz", "kiremit", "kum", "gok", "gul"] as const).map((t): [string, string, string] => [`--ton-${t}`, al(blk, `--ton-${t}`), al(blk, `--ton-${t}-fill`)]),
      ];
      for (const [n, yazi, dolgu] of doldur) {
        const dalga = karisim(dolgu, yuzey, 0.1);
        expect(karsit(yazi, dalga), `${n} on its wash`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("19-SON-02: keeps the accent's text readable on its own 12 % tint and its 20 % hover tint (the secondary button), over the canvas and the surface", () => {
      const dolgu = al(blk, "--accent-fill");
      for (const zemin of [canvas, yuzey]) {
        for (const oran of [0.12, TINT_HOVER]) expect(karsit(al(blk, "--accent"), karisim(dolgu, zemin, oran)), `accent on ${oran} tint over ${zemin}`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("19-SON-02: keeps the text of the filled red button (Dosyayı kapat) at 4.5:1 on its red", () => {
      expect(karsit(al(ORTAK, "--on-fill"), al(ORTAK, "--bad-solid"))).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps the filled button's text at 4.5:1 on the accent", () => {
      expect(karsit(al(ORTAK, "--on-accent"), al(blk, "--accent"))).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps the text of the solid accent (the filled button, the rail, the chosen day) at 4.5:1, as bright as that allows", () => {
      const dolu = al(blk, "--accent-solid");
      expect(karsit(al(ORTAK, "--on-accent"), dolu)).toBeGreaterThanOrEqual(4.5);
      // in light, no darker than the accessible text accent: the bright system colour, deepened only as far as white text needs
      if (k === 0) expect(parlaklik(rgb(dolu))).toBeGreaterThanOrEqual(parlaklik(rgb(al(blk, "--accent"))) - 1e-9);
    });
  });
});

const MACHADO: Record<string, number[][]> = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const goruntu = (h: string, k: string): V3 => {
  const l = rgb(h).map(dogrusal);
  const m = MACHADO[k] as number[][];
  return [0, 1, 2].map((i) => Math.min(1, Math.max(0, (m[i] as number[]).reduce((s, x, j) => s + x * (l[j] as number), 0)))) as V3;
};
const lab = ([r, g, b]: V3): V3 => {
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (n: number): number => (n > 0.008856 ? Math.cbrt(n) : 7.787 * n + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
};

describe.each(PALETLER)("the month chart in palette %s", (ad) => {
  const blk = blok(baslik(ad));
  describe.each([["light", 0], ["dark", 1]] as const)("%s", (_mod, k) => {
    const onceki = cift(blk, "--grafik-onceki")[k];
    const bu = cift(blk, "--accent")[k];
    it("keeps both series at 3:1 on the page", () => {
      for (const sayfa of ["--canvas", "--surface"]) {
        expect(karsit(onceki, cift(ORTAK, sayfa)[k])).toBeGreaterThanOrEqual(3);
        expect(karsit(bu, cift(ORTAK, sayfa)[k])).toBeGreaterThanOrEqual(3);
      }
    });
    it("gives the two years clearly different hues, not two shades of one", () => {
      const aci = (h: string): number => { const [, x, y] = lab(rgb(h).map(dogrusal) as V3); return (Math.atan2(y, x) * 180) / Math.PI; };
      const fark = Math.abs(((aci(bu) - aci(onceki) + 540) % 360) - 180);
      expect(fark).toBeGreaterThanOrEqual(60);
    });
    it("keeps the two series apart for colour blindness", () => {
      for (const tur of Object.keys(MACHADO)) {
        const [p, q] = [lab(goruntu(bu, tur)), lab(goruntu(onceki, tur))];
        expect(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), tur).toBeGreaterThanOrEqual(30);
      }
    });
  });
});

describe("Pudra's blush rail (light)", () => {
  const blk = blok(baslik("pudra"));
  const acik = (n: string): string => cift(blk, n)[0];

  it("keeps every word on the rail at 4.5:1, from its top to its foot, and on the chosen place", () => {
    for (const zemin of ["--rail-bg", "--rail-bg-2"]) {
      for (const yazi of ["--rail-ink", "--rail-ink-strong"]) expect(karsit(acik(yazi), acik(zemin)), `${yazi} on ${zemin}`).toBeGreaterThanOrEqual(4.5);
    }
    // the chosen place is a white tile in light (its dark value is a mix, not a plain colour)
    expect(blk).toMatch(/--rail-chosen: light-dark\(#FFFFFF,/);
    expect(karsit(acik("--rail-chosen-ink"), "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(karsit(acik("--rail-logo-fg"), acik("--rail-logo-bg"))).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the pink apart from the red that means overdue", () => {
    for (const k of [0, 1] as const) {
      const [p, q] = [lab(goruntu(cift(blk, "--accent")[k], "deutan")), lab(goruntu(cift(ORTAK, "--bad")[k], "deutan"))];
      expect(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])).toBeGreaterThanOrEqual(15);
    }
  });
});

