import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const oku = (d: string) => readFileSync(new URL(d, import.meta.url), "utf8");

// release 2.16 P2: the one big style file of the screens was cut into one file per place, with no rule edited
describe("screens.css is only the list of the place files", () => {
  it("is under 100 lines", () => {
    expect(oku("./screens.css").split("\n").length).toBeLessThan(100);
  });
  it.each(["bugun", "dosyalar", "dosya", "muvekkil", "takvim", "belge", "mali", "hukuk", "asistan", "ayarlar", "kabuk"])("the place file %s.css exists", (yer) => {
    expect(existsSync(new URL(`./${yer}.css`, import.meta.url))).toBe(true);
  });
  it("imports only files that exist", () => {
    for (const m of oku("./screens.css").matchAll(/@import "\.\/([^"]+)";/g)) {
      expect(existsSync(new URL(`./${m[1]}`, import.meta.url)), m[1]).toBe(true);
    }
  });
});
