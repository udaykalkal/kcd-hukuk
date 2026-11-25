import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** Every colour follows the look: no custom property is read that nothing defines, and no rgb()/hsl() literal sits outside tokens.css. */
const KOK = fileURLToPath(new URL("..", import.meta.url));
const TOKENS = "gorunum/tokens.css";
// set per element from code (the week order, a tone built from a name), not colours
const KOD_ILE = new Set(["--o", "--ton-"]);

const topla = (klasor: string): string[] =>
  readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    return statSync(yol).isDirectory() ? topla(yol) : [yol];
  });
const dosyalar = topla(KOK).filter((y) => /\.(css|tsx)$/.test(y) && !/\.test\.tsx$/.test(y));
const yorumsuz = (m: string): string => m.replace(/\/\*[\s\S]*?\*\//g, "");

describe("colours come from the look tokens", () => {
  it("every var(--x) read in css or tsx is defined somewhere", () => {
    const tanimli = new Set<string>(KOD_ILE);
    const okunan = new Map<string, string>();
    for (const y of dosyalar) {
      const m = yorumsuz(readFileSync(y, "utf8"));
      for (const t of m.matchAll(/(--[a-z0-9-]+)\s*:/g)) tanimli.add(t[1] ?? "");
      for (const t of m.matchAll(/["'`](--[a-z0-9-]+)["'`]/g)) tanimli.add(t[1] ?? "");
      for (const t of m.matchAll(/var\((--[a-z0-9-]+)/g)) okunan.set(t[1] ?? "", y);
    }
    const eksik = [...okunan].filter(([ad]) => !tanimli.has(ad)).map(([ad, y]) => `${ad} (${y})`);
    expect(eksik).toEqual([]);
  });

  it("no rgb()/rgba()/hsl() literal outside tokens.css", () => {
    const kotu: string[] = [];
    for (const y of dosyalar) {
      if (y.endsWith(TOKENS)) continue;
      yorumsuz(readFileSync(y, "utf8")).split("\n").forEach((s, i) => {
        if (/\b(rgba?|hsla?)\(/.test(s)) kotu.push(`${y}:${i + 1}`);
      });
    }
    expect(kotu).toEqual([]);
  });
});
