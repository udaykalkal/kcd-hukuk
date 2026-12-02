import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ekranCss } from "./ekranCss";

// a print sheet may hide the program only while it is on the page: two bare rules hid each other's sheet and every print was blank
describe("print styles", () => {
  it.each([["./hesapYazdir.css", "hk-yazdir-kok"], ["./screens.css", "bw-yazdir-kok"]])("%s hides the rest only beside its own sheet", (dosya, kok) => {
    const css = dosya === "./screens.css" ? ekranCss() : readFileSync(new URL(dosya, import.meta.url), "utf8");
    expect(css).not.toMatch(/^\s*body > \*:not\(/m);
    expect(css).toContain(`body:has(> .${kok}) > *:not(.${kok})`);
  });
});

// the browser writes the date and the web address into the page margin: with no margin it has nowhere to write them
describe("printed paper carries no date or address", () => {
  const oku = (d: string) => (d === "./screens.css" ? ekranCss() : readFileSync(new URL(d, import.meta.url), "utf8"));
  it("sets the page margin to nothing and keeps the margin inside each sheet, on every page", () => {
    expect(oku("./hesapYazdir.css")).toContain("@page { size: A4; margin: 0; }");
    for (const [d, sinif] of [["./hesapYazdir.css", ".hk-yazdir"], ["./screens.css", ".bw-yazdir"]] as const) {
      expect(oku(d)).toMatch(new RegExp(`\\${sinif} \\{[^}]*padding: 16mm 18mm;[^}]*box-decoration-break: clone`));
    }
  });
});


// the month table of Mali spilled over the cards below it: a box with a height limit scrolls what does not fit
describe("the chart's table view", () => {
  it("scrolls inside its card", () => {
    expect(readFileSync(new URL("./mali.css", import.meta.url), "utf8")).toMatch(/\.cb-tablo \{[^}]*max-height: 320px;[^}]*overflow: auto;/);
  });
});

// found on live: the model list took the whole header and the effort list fell under it
describe("the model choice on a screen", () => {
  it("keeps its lists compact on one line, and takes its own line only on a phone", () => {
    const css = ekranCss();
    expect(css).toMatch(/\.mm-ekran \{[^}]*flex-wrap: nowrap;/);
    expect(css).toMatch(/\.mm-ekran \.select \{[^}]*width: auto;[^}]*max-width: 220px;/);
    // the office's look: a capsule in the soft accent, like the buttons beside it
    expect(css).toMatch(/\.mm-ekran \.select \{[^}]*border-radius: var\(--r-pill\);[^}]*background-color: var\(--tint\);[^}]*color: var\(--accent\);/);
    // 19-SON-06: the `.as-ctx` phone rule is gone with the markup that carried it (nothing in src/ui uses it)
    expect(css).not.toMatch(/\.as-ctx/);
  });
});
