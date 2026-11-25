import { readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** One look for every native field: the base rule exists, and no drop-down carries a class outside the kit's. */
const KOK = fileURLToPath(new URL("../", import.meta.url));
const IZINLI = new Set(["select", "sm", "bw-stil", "bs-mv", "mm-sec"]);

const dosyalar = (klasor: string): string[] =>
  readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    if (statSync(yol).isDirectory()) return dosyalar(yol);
    return /\.tsx$/.test(ad) && !/\.test\.tsx$/.test(ad) ? [yol] : [];
  });

describe("native fields share the kit look", () => {
  it("the base CSS styles every select by element, without the native arrow", () => {
    const css = readFileSync(join(KOK, "gorunum/components.css"), "utf8");
    expect(css).toMatch(/:where\(select\), \.select \{[^}]*appearance: none/);
    expect(css).toMatch(/:where\(select, textarea, input/);
  });

  it("every <select> in src/ui has no class, or the kit's select class with only the allowed modifiers", () => {
    const kotu: string[] = [];
    let say = 0;
    for (const yol of dosyalar(KOK)) {
      const kaynak = readFileSync(yol, "utf8");
      for (const m of kaynak.matchAll(/<select\b([\s\S]{0,200})/g)) {
        say++;
        const c = /^[^>]*?className="([^"]*)"/.exec(m[1] ?? "");
        if (!c) continue;
        const parcalar = (c[1] ?? "").split(/\s+/).filter(Boolean);
        if (!parcalar.includes("select") || !parcalar.every((p) => IZINLI.has(p))) kotu.push(`${yol}: ${c[1] ?? ""}`);
      }
    }
    expect(say).toBeGreaterThan(30);
    expect(kotu).toEqual([]);
  });
});
