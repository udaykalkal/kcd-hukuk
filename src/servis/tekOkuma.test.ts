import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * 20-K-03: no calculator reads an office table in a way of its own. The ways the old code had are named below; each may
 * appear only in the file that defines it, in the test oracle (`sahteHesapEskiYol.ts`) and, until the screen lane
 * (20-UB-01 / 20-UB-02) moves the three screens to `hesapSonucu`, in the screens listed under BEKLEYEN_EKRANLAR.
 */
const KOK = fileURLToPath(new URL("../", import.meta.url));

function dosyalar(klasor: string): string[] {
  return readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    if (statSync(yol).isDirectory()) return dosyalar(yol);
    return /\.(ts|tsx)$/.test(ad) && !/\.test\.(ts|tsx)$/.test(ad) ? [yol] : [];
  });
}

/** Each old way: the pattern, the files that may name it (definitions and the oracle). */
const ESKI_YOLLAR: { ad: string; desen: RegExp; izinli: string[] }[] = [
  { ad: "tarifeDegeri (yearly tariff by hand)", desen: /\btarifeDegeri\(/, izinli: ["alan/hukuk/vergiTarifeYili.ts", "servis/sahteHesapEskiYol.ts"] },
  { ad: "donemUcreti / aylikUcretler (minimum wage by hand)", desen: /\b(donemUcreti|aylikUcretler)\(/, izinli: ["alan/hukuk/ucretDonemi.ts", "servis/sahteHesapEskiYol.ts"] },
  { ad: "kidemTavaniGunde / kidemTavaniSonu (severance ceiling by hand)", desen: /\b(kidemTavaniGunde|kidemTavaniSonu)\(/, izinli: ["alan/hukuk/kidemTavani.ts", "servis/resmiGirdi.ts", "servis/sahteHesapEskiYol.ts"] },
  { ad: "resmiGirdiKur (the form's table texts)", desen: /\bresmiGirdiKur\(/, izinli: ["servis/resmiGirdi.ts"] },
  { ad: "tabloOkuma(gorunum) (the screen's view as a reader)", desen: /\btabloOkuma\(/, izinli: ["servis/hesapModul.ts"] },
];

/** The screens still on the old way. They go in 20-UB-01 / 20-UB-02; this list may only shrink. */
const BEKLEYEN_EKRANLAR = [
  "ui/ekranlar/hukuk/GenelHesap.tsx",
  "ui/ekranlar/hukuk/Hesapla.tsx",
  "ui/ekranlar/hukuk/HukukSayfa.tsx",
  "ui/ekranlar/hukuk/ModulSayfasi.tsx",
];

describe("20-K-03: every table read goes one way (tabloDegeri)", () => {
  const hepsi = dosyalar(KOK).map((y) => ({ yol: relative(KOK, y).split("\\").join("/"), metin: readFileSync(y, "utf8") }));

  it("each old way of reading is named only where it is defined, in the oracle, or in a screen that has not moved yet", () => {
    const fazla: string[] = [];
    for (const e of ESKI_YOLLAR) {
      for (const d of hepsi) {
        if (!e.desen.test(d.metin) || d.yol === "servis/sahteHesapEskiYol.ts" || e.izinli.includes(d.yol) || BEKLEYEN_EKRANLAR.includes(d.yol)) continue;
        // a screen file nobody listed, or a core file: a direct read is left
        if (d.yol.startsWith("ui/") && !/\.tsx?$/.test(d.yol)) continue;
        fazla.push(`${d.yol}: ${e.ad}`);
      }
    }
    expect(fazla, "direct reads left").toEqual([]);
  });

  it("the calculators of src/alan/hesap never know the screen's view of the tables (TabloGorunumu, gorunum): they ask the reader", () => {
    const suclu = hepsi.filter((d) => d.yol.startsWith("alan/hesap/") && /\bTabloGorunumu\b|\bgorunum\b/.test(d.metin)).map((d) => d.yol);
    expect(suclu).toEqual([]);
  });

  it("the waiting-screens list names real files that still use an old way (the list shrinks, never stays stale)", () => {
    for (const yol of BEKLEYEN_EKRANLAR) {
      const d = hepsi.find((x) => x.yol === yol);
      expect(d, yol).toBeDefined();
      expect(ESKI_YOLLAR.some((e) => d && e.desen.test(d.metin)), `${yol} no longer uses an old way: take it off the list`).toBe(true);
    }
  });
});
