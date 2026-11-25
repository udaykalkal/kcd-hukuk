import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// A `// …` comment written after a closing `>` or `/>` in JSX is not a comment: React prints it on the screen
// (found on Hukuk › Süre hesabı, 25.11.2026: "// katman: baslik-degil" shown beside the date field).
function dosyalar(kok: string): string[] {
  return readdirSync(kok).flatMap((ad) => {
    const yol = join(kok, ad);
    if (statSync(yol).isDirectory()) return dosyalar(yol);
    return ad.endsWith(".tsx") && !ad.includes(".test.") ? [yol] : [];
  });
}

describe("no comment text printed on screen", () => {
  it("no JSX line ends a tag and then starts a // comment", () => {
    const bulunan: string[] = [];
    for (const yol of dosyalar("src/ui")) {
      readFileSync(yol, "utf8").split("\n").forEach((satir, i) => {
        if (/(\/>|[^=]>)\s+\/\/\s/.test(satir) && !/^\s*\/\//.test(satir) && !/=>\s+\/\//.test(satir)) bulunan.push(`${yol}:${i + 1}`);
      });
    }
    expect(bulunan).toEqual([]);
  });
});
