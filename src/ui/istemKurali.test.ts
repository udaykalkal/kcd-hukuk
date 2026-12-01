import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function kaynaklar(klasor: string): string[] {
  return readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    if (statSync(yol).isDirectory()) return kaynaklar(yol);
    return /\.(ts|tsx)$/.test(ad) && !/\.test\.tsx?$/.test(ad) ? [yol] : [];
  });
}

/** 16-U-07: the question is the lawyer's or the feature's instruction; document, selection and paragraph text go in their own fields. */
describe("no screen builds a question that contains document text", () => {
  it("no screen calls a builder that puts the text inside the question", () => {
    const eski = /\b(?:secimIstemi|guclendirIstemi|gozdenGecirIstemi)\s*\(/;
    expect(kaynaklar("src/ui").filter((y) => eski.test(readFileSync(y, "utf8")))).toEqual([]);
  });
  it("no screen writes a text label such as 'Paragraf:' or 'Seçili metin:' into a question", () => {
    const etiket = /["'`](?:[^"'`\n]*\\n)?(?:Paragraf|Seçili metin|Taslak):\\n/;
    expect(kaynaklar("src/ui").filter((y) => etiket.test(readFileSync(y, "utf8")))).toEqual([]);
  });
});
