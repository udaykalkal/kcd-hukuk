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

describe("19-UA-10 one filled button per view", () => {
  it("the forms inside the cards of the file page (summary, stage tasks, süre, vekalet) save with a tinted button, not a second filled one", () => {
    for (const ad of ["OzetKart.tsx", "AsamaGorevleri.tsx", "SureBlok.tsx", "VekaletKarti.tsx"]) {
      const k = readFileSync(resolve(klasor, ad), "utf8");
      expect(k, ad).not.toMatch(/className="btn[^"]*\bprimary\b/);
    }
  });
});

describe("19-UA (look, rule 7) the file page's tab row is the shared Segment: no scroll arrow, no cut letter", () => {
  it("Dosya.tsx draws its tabs with Segment, not the old Sekmeler with arrows", () => {
    const k = readFileSync(resolve(klasor, "Dosya.tsx"), "utf8");
    expect(k).toContain("<DosyaSekmeleri");
    expect(readFileSync(resolve(klasor, "DosyaSekmeleri.tsx"), "utf8")).toContain("<Segment");
    expect(k).not.toContain("<Sekmeler");
  });
});
