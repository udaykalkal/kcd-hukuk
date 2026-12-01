import { readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/** The word is "Asistan" (19-UA-11): no screen text with "Agent" under the three screen folders of this lane. */
function kaynaklar(klasor: string): string[] {
  return readdirSync(klasor).flatMap((a) => {
    const yol = resolve(klasor, a);
    if (statSync(yol).isDirectory()) return kaynaklar(yol);
    return /\.(ts|tsx)$/.test(a) && !/\.test\./.test(a) ? [yol] : [];
  });
}
const SOZ = /("|'|`|>)[^"'`<>]*\bAgent(['’ı]|[ "'`<.,:]|$)/;

describe("19-UA-11 the word is Asistan on every screen of the assistant, document window and file page", () => {
  it("no 'Agent' in a string or JSX text (comments and code names are not screen text)", () => {
    const bulunan: string[] = [];
    for (const ekran of ["asistan", "belge", "dosya"]) {
      for (const dosya of kaynaklar(resolve(process.cwd(), "src/ui/ekranlar", ekran))) {
        readFileSync(dosya, "utf8").split("\n").forEach((satir, i) => {
          if (/^\s*(\/\/|\*|\/\*)/.test(satir)) return;
          if (SOZ.test(satir)) bulunan.push(`${dosya.split("src/ui/")[1]}:${i + 1}`);
        });
      }
    }
    expect(bulunan).toEqual([]);
  });
});
