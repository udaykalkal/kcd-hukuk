import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const klasor = resolve(process.cwd(), "src/ui/ekranlar/dosya");
const kaynaklar = readdirSync(klasor).filter((a) => /\.tsx$/.test(a) && !/\.test\./.test(a)).map((a) => [a, readFileSync(resolve(klasor, a), "utf8")] as const);

describe("19-UA-09 the same word for adding", () => {
  it("no '+ Ekle', 'Yeni ▾' or '+ Yeni belge' in the headers of the file and client pages", () => {
    for (const [ad, k] of kaynaklar) {
      expect(k, ad).not.toMatch(/>\s*\+ Ekle\s*</);
      expect(k, ad).not.toContain("Yeni ▾");
      expect(k, ad).not.toContain("+ Yeni belge");
      expect(k, ad).not.toContain('etiket="Yeni"');
    }
  });
});
