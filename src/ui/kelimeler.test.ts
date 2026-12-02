import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * 19-SON-03: words a lawyer does not say. A screen's text (a string or JSX text, never a comment or a code name) must not hold
 * them. The glossary is in `docs/TASARIM.md`. `dilYasaklari.test.ts` keeps the older list (program talk, "satır").
 */
const YASAK: [RegExp, string][] = [
  [/\bAgent(['’ı]|[ .,:;!?)]|$)/, "Agent (the word is Asistan)"],
  [/Dosya asistanı|Dosya sohbet|Yapay zek[aâ]/i, "Dosya asistanı / Dosya sohbeti / Yapay zekâ"],
  [/Kişisel cihazda şifreli|kurtarma kullanılabilir/i, "device-recovery wording"],
  [/Konu sözcüğü örtüşen/i, "keyword-overlap wording"],
  [/\bFree\b|\buno\b/, "tier or engine codes"],
  [/düzeltme önerisi/i, "'N kayıtta düzeltme önerisi' (say what the lawyer can do)"],
];

function kaynaklar(klasor: string): string[] {
  return readdirSync(klasor).flatMap((a) => {
    const yol = join(klasor, a);
    if (statSync(yol).isDirectory()) return kaynaklar(yol);
    return /\.(ts|tsx)$/.test(a) && !/\.test\./.test(a) ? [yol] : [];
  });
}
/** A line's screen text: what stands in quotes or between > and <; a comment line has none. */
function metinler(satir: string): string[] {
  if (/^\s*(\/\/|\*|\/\*)/.test(satir)) return [];
  return [...satir.matchAll(/"([^"]*)"|'([^']*)'|`([^`]*)`|>([^<>{}]+)</g)].map((m) => m[1] ?? m[2] ?? m[3] ?? m[4] ?? "");
}

describe("19-SON-03: words a lawyer uses", () => {
  it("no banned word in the text of any screen under src/ui", () => {
    const bulunan: string[] = [];
    for (const yol of kaynaklar(join(process.cwd(), "src/ui"))) {
      // the old release notes are history: they say what the program was called on the day
      if (yol.endsWith("surumNotlari.ts")) continue;
      readFileSync(yol, "utf8").split("\n").forEach((satir, i) => {
        for (const t of metinler(satir)) for (const [r, ad] of YASAK) if (r.test(t)) bulunan.push(`${relative(process.cwd(), yol)}:${i + 1} ${ad}`);
      });
    }
    expect(bulunan).toEqual([]);
  });
});
