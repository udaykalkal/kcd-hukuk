import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** The four breakpoints of the program: a width rule is written at 600 / 900 / 1200 / 1600 (as min-width, or one pixel below as max-width). */
const IZINLI = new Set([599, 600, 899, 900, 1199, 1200, 1599, 1600]);

describe("breakpoints", () => {
  it("every width media query sits on 600, 900, 1200 or 1600", () => {
    const klasor = join(process.cwd(), "src/ui/gorunum");
    const hatali: string[] = [];
    for (const ad of readdirSync(klasor).filter((x) => x.endsWith(".css"))) {
      readFileSync(join(klasor, ad), "utf8").split("\n").forEach((satir, i) => {
        if (!satir.includes("@media")) return;
        const sorgu = satir.slice(satir.indexOf("@media")).split("{")[0] ?? "";
        for (const m of sorgu.matchAll(/(?:min|max)-width:\s*(\d+)px/g)) {
          if (!IZINLI.has(Number(m[1]))) hatali.push(`${ad}:${i + 1} ${m[0]}`);
        }
      });
    }
    expect(hatali).toEqual([]);
  });
});
