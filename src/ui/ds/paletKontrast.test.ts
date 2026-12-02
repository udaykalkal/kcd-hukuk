import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * 20-DS-03 (decision D-2): the side menu is neutral in the default palette (the accent only on the chosen place); today's
 * saturated blue stays as the palette "Klasik mavi"; a lawyer's stored palette keeps its own rail. Every palette, light and
 * dark, is resolved from tokens.css the way the browser does (specificity, then file order) and its rail keeps 4.5:1.
 */
const css = readFileSync("src/ui/gorunum/tokens.css", "utf8");

type V3 = [number, number, number];
interface Renk { c: V3; a: number }
const hexRenk = (h: string): Renk => ({ c: [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as V3, a: 1 });
const dogrusal = (c: number): number => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const parlaklik = (v: V3): number => 0.2126 * dogrusal(v[0]) + 0.7152 * dogrusal(v[1]) + 0.0722 * dogrusal(v[2]);
const karsit = (a: V3, b: V3): number => {
  const [la, lb] = [parlaklik(a), parlaklik(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
const ustune = (on: Renk, arka: V3): V3 => on.c.map((x, i) => x * on.a + (arka[i] as number) * (1 - on.a)) as V3;

/** Splits at commas outside brackets. */
function bol(s: string): string[] {
  const out: string[] = [];
  let derin = 0;
  let bas = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "(") derin++;
    else if (s[i] === ")") derin--;
    else if (s[i] === "," && derin === 0) {
      out.push(s.slice(bas, i).trim());
      bas = i + 1;
    }
  }
  out.push(s.slice(bas).trim());
  return out;
}

interface Kural { selector: string; ozgullukSirasi: number; sira: number; bildirimler: Map<string, string> }
const KURALLAR: Kural[] = [];
{
  let sira = 0;
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const bildirimler = new Map<string, string>();
    const govde = (m[2] ?? "").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const d of govde.matchAll(/(--[\w-]+):\s*([^;]+);/g)) bildirimler.set(d[1] as string, (d[2] ?? "").trim());
    KURALLAR.push({ selector: (m[1] ?? "").replace(/\/\*[\s\S]*?\*\//g, "").trim(), ozgullukSirasi: 0, sira: sira++, bildirimler });
  }
}

/** The custom properties on <html> for a palette: `:root` (specificity 1) and `:root[data-palet="p"]` (2), in cascade order. */
function kokTokenlari(palet: string): Map<string, string> {
  const secili = KURALLAR.flatMap((k) =>
    bol(k.selector).flatMap((s) => (s === ":root" ? [{ oz: 1, k }] : s === `:root[data-palet="${palet}"]` ? [{ oz: 2, k }] : [])),
  ).sort((a, b) => a.oz - b.oz || a.k.sira - b.k.sira);
  const harita = new Map<string, string>();
  for (const { k } of secili) for (const [ad, deger] of k.bildirimler) harita.set(ad, deger);
  return harita;
}

function coz(harita: Map<string, string>, ifade: string, k: 0 | 1): Renk {
  const s = ifade.trim();
  if (s.startsWith("light-dark(")) return coz(harita, bol(s.slice("light-dark(".length, -1))[k] as string, k);
  if (s.startsWith("#")) return hexRenk(s);
  if (s.startsWith("var(")) {
    const ad = s.slice(4, -1).trim();
    const d = harita.get(ad);
    if (d === undefined) throw new Error(`no value for ${ad}`);
    return coz(harita, d, k);
  }
  if (s.startsWith("color-mix(")) {
    const [, a, b] = bol(s.slice("color-mix(".length, -1));
    const [renkA, oranA] = [/^(.*?)\s+(\d+)%$/.exec(a ?? "")?.[1] ?? "", Number(/(\d+)%$/.exec(a ?? "")?.[1]) / 100];
    const x = coz(harita, renkA, k);
    const y = coz(harita, b ?? "", k);
    return { c: x.c.map((v, i) => v * oranA + (y.c[i] as number) * (1 - oranA)) as V3, a: 1 };
  }
  const r = /^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(s);
  if (r) return { c: [Number(r[1]), Number(r[2]), Number(r[3])], a: Number(r[4]) };
  throw new Error(`cannot read ${s}`);
}

const PALETLER = ["klasik", "grafit", "lagun", "zumrut", "alacakaranlik", "pudra"] as const;
const MODLAR = [["light", 0], ["dark", 1]] as const;

describe("the palettes of tokens.css", () => {
  it("are exactly Klasik mavi (the base), Grafit, Lagün, Zümrüt, Alacakaranlık and Pudra: Gökyüzü is removed", () => {
    const bulunan = new Set([...css.matchAll(/:root\[data-palet="(\w+)"\]/g)].map((m) => m[1]));
    expect([...bulunan].sort()).toEqual(["alacakaranlik", "grafit", "klasik", "lagun", "pudra", "zumrut"]);
    expect(css).not.toContain("gokyuzu\"]");
  });

  it("Klasik mavi is the base look with the agreed values: accent #0058D0, fill #0A6CF0, side menu #0B4FC4", () => {
    const k = kokTokenlari("klasik");
    const taban = kokTokenlari("zzz");
    expect(k.get("--accent")).toBe("light-dark(#0058D0, #409CFF)");
    expect(k.get("--accent-fill")).toMatch(/^light-dark\(#0A6CF0,/);
    expect(k.get("--rail-bg")).toMatch(/^light-dark\(#0B4FC4,/);
    for (const ad of ["--accent", "--accent-fill", "--accent-solid", "--rail-bg"]) expect(taban.get(ad), `${ad} without an attribute`).toBe(k.get(ad));
  });

  it("Grafit has the agreed accent #3A3A3F and fill #636368 and a neutral column", () => {
    const t = kokTokenlari("grafit");
    expect(t.get("--accent")).toMatch(/^light-dark\(#3A3A3F,/);
    expect(t.get("--accent-fill")).toMatch(/^light-dark\(#636368,/);
    for (const ad of ["--rail-bg", "--rail-bg-2", "--rail-ink", "--rail-ink-strong", "--rail-hover", "--rail-search", "--rail-logo-bg", "--rail-logo-fg"]) {
      expect(t.get(ad), ad).not.toMatch(/accent/);
    }
    expect(t.get("--rail-chosen")).toMatch(/^light-dark\(#FFFFFF,/);
    for (const ad of ["--rail-bg", "--rail-bg-2"]) {
      const [r, g, b] = coz(t, t.get(ad) as string, 0).c;
      expect(Math.max(r, g, b) - Math.min(r, g, b), ad).toBeLessThanOrEqual(12);
      expect(Math.min(r, g, b), ad).toBeGreaterThanOrEqual(200);
    }
  });

  it("a stored palette keeps its own rail exactly as it was (saturated: the accent's solid colour in light, black in dark)", () => {
    for (const p of ["lagun", "zumrut", "alacakaranlik"]) {
      const t = kokTokenlari(p);
      expect(t.get("--rail-bg"), p).toBe("light-dark(var(--accent-solid), #000000)");
      expect(t.get("--rail-ink"), p).toBe("light-dark(#FFFFFF, var(--ink-3))");
      expect(t.get("--rail-ink-strong"), p).toBe("light-dark(#FFFFFF, var(--ink-2))");
      expect(t.get("--rail-logo-bg"), p).toBe("light-dark(#FFFFFF, var(--accent-solid))");
      expect(t.get("--rail-hover"), p).toBe("light-dark(rgba(255, 255, 255, .12), rgba(255, 255, 255, .06))");
    }
    expect(kokTokenlari("pudra").get("--rail-bg")).toBe("light-dark(#FBE4EC, #000000)");
  });
});

/** 2.21: the derived set of every look: text accent and white/black words on the fill, on the tint, and the tint itself is ~12 %. */
describe.each(PALETLER)("the accent set of palette %s", (palet) => {
  const t = kokTokenlari(palet);
  describe.each(MODLAR)("%s", (_mod, k) => {
    const al = (ad: string): Renk => coz(t, t.get(ad) as string, k);
    const yuzey = al("--surface").c;
    const tint = (): V3 => ustune({ c: al("--accent-fill").c, a: 0.12 }, yuzey);
    it("the accent text keeps 4.5:1 on the surface and on its own tint", () => {
      expect(karsit(al("--accent").c, yuzey), "accent on surface").toBeGreaterThanOrEqual(4.5);
      expect(karsit(al("--accent").c, tint()), "accent on tint").toBeGreaterThanOrEqual(4.5);
    });
    it("the tint is about 12 % of the fill (the token says so)", () => {
      expect(t.get("--tint")).toMatch(/color-mix\(in srgb, var\(--accent-fill\) 12%, transparent\)/);
    });
    it("the words on the filled button keep 4.5:1", () => {
      const yazi = k === 0 ? [255, 255, 255] : [0, 0, 0];
      expect(karsit(yazi as V3, al("--accent-solid").c)).toBeGreaterThanOrEqual(4.5);
    });
  });
});

/** The shared tint families: ink on its own tint (and on the surface for the dot-less text) keeps 4.5:1 in light and in dark. */
describe.each(["blue", "green", "orange", "purple", "teal", "pink", "red", "grey"])("the tint family %s", (aile) => {
  const t = kokTokenlari("klasik");
  describe.each(MODLAR)("%s", (_mod, k) => {
    it("has a background, an ink and a dot, and the ink keeps 4.5:1 on the background", () => {
      for (const parca of ["bg", "ink", "dot"]) expect(t.get(`--t-${aile}-${parca}`), parca).toBeTruthy();
      const yuzey = coz(t, t.get("--surface") as string, k).c;
      const bg = ustune(coz(t, t.get(`--t-${aile}-bg`) as string, k), yuzey);
      expect(karsit(coz(t, t.get(`--t-${aile}-ink`) as string, k).c, bg)).toBeGreaterThanOrEqual(4.5);
    });
  });
});

/**
 * The four palettes that keep today's saturated rail are NOT changed by D-2, and two of today's values sit below 4.5:1: the
 * rail's words on the search field and on a hovered place in light (white words on a white tint over the saturated colour) and the
 * logo's mark in dark (white on the accent's solid colour). They are measured here as floors so they cannot get worse; the owner's colour
 * review of the next release decides what they become. The default palette and Pudra meet the full 4.5:1.
 */
const SATTIRILMIS = new Set(["lagun", "zumrut", "alacakaranlik"]);
const ARAMA_TABANI = 3.4;
const LOGO_TABANI = 1.9;
const UZERINDE_TABANI = 3.7;

describe.each(PALETLER)("the side menu in palette %s", (palet) => {
  const t = kokTokenlari(palet);
  const eski = SATTIRILMIS.has(palet);
  describe.each(MODLAR)("%s", (mod, k) => {
    const al = (ad: string): Renk => coz(t, t.get(ad) as string, k);
    const zeminler = (): V3[] => [al("--rail-bg").c, al("--rail-bg-2").c];

    it("keeps its words and glyphs at 4.5:1 from the top of the column to its foot", () => {
      for (const zemin of zeminler()) {
        for (const yazi of ["--rail-ink", "--rail-ink-strong"]) expect(karsit(al(yazi).c, zemin), `${yazi} on ${zemin}`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("keeps the search field's words at 4.5:1 (today's saturated palettes: not below today's floor in light)", () => {
      const taban = eski && mod === "light" ? ARAMA_TABANI : 4.5;
      for (const zemin of zeminler()) expect(karsit(al("--rail-ink").c, ustune(al("--rail-search"), zemin)), "ink on the search field").toBeGreaterThanOrEqual(taban);
    });

    it("keeps a hovered place's words at 4.5:1 (today's saturated palettes: not below today's floor in light)", () => {
      const taban = eski && mod === "light" ? UZERINDE_TABANI : 4.5;
      for (const zemin of zeminler()) expect(karsit(al("--rail-ink-strong").c, ustune(al("--rail-hover"), zemin)), "strong ink on hover").toBeGreaterThanOrEqual(taban);
    });

    it("keeps the chosen place's words at 4.5:1 on its tile", () => {
      for (const zemin of zeminler()) expect(karsit(al("--rail-chosen-ink").c, ustune(al("--rail-chosen"), zemin))).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps the logo's mark at 4.5:1 on its tile (today's saturated palettes: not below today's floor in dark)", () => {
      const taban = eski && mod === "dark" ? LOGO_TABANI : 4.5;
      expect(karsit(al("--rail-logo-fg").c, al("--rail-logo-bg").c)).toBeGreaterThanOrEqual(taban);
    });

    it("keeps the logo's tile apart from the column (3:1) and the chosen place findable on it", () => {
      for (const zemin of zeminler()) {
        expect(karsit(al("--rail-logo-bg").c, zemin), "logo tile on the column").toBeGreaterThanOrEqual(3);
        expect(karsit(ustune(al("--rail-chosen"), zemin), zemin), "chosen on the column").toBeGreaterThanOrEqual(1.05);
      }
    });
  });
});

describe("the picker's small preview of each look", () => {
  const palet = readFileSync("src/ui/gorunum/palet.css", "utf8");
  it("shows Grafit's column neutral and the saturated looks' column in their accent", () => {
    expect(palet).toMatch(/\.palet-onizle \.rayi \{[^}]*background-color: var\(--rail-notr\)/);
    for (const p of ["klasik", "lagun", "zumrut", "alacakaranlik", "pudra"]) expect(palet).toContain(`[data-palet="${p}"]`);
    expect(palet).toMatch(/\.rayi \{ background-color: light-dark\(var\(--accent-solid\)/);
  });
});
