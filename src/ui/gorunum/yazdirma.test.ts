import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// a print sheet may hide the program only while it is on the page: two bare rules hid each other's sheet and every print was blank
describe("print styles", () => {
  it.each([["./hesapYazdir.css", "hk-yazdir-kok"], ["./screens.css", "bw-yazdir-kok"]])("%s hides the rest only beside its own sheet", (dosya, kok) => {
    const css = readFileSync(new URL(dosya, import.meta.url), "utf8");
    expect(css).not.toMatch(/^\s*body > \*:not\(/m);
    expect(css).toContain(`body:has(> .${kok}) > *:not(.${kok})`);
  });
});
