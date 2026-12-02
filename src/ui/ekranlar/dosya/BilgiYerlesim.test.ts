import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../../gorunum/dosya.css", import.meta.url), "utf8");

describe("19-UA-02 (b) Bilgiler: label and value sit side by side in a narrow column", () => {
  it("the column is at most 640 px wide and the value is left-aligned next to its label", () => {
    expect(css).toMatch(/\.dy-bilgi-sekme \{ max-width: 640px; \}/);
    const dd = /\.dy-bilgi-sekme \.kv > dd \{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(dd).toContain("text-align: left");
    expect(dd).not.toContain("flex-end");
  });
});

describe("19-UA-02 (e) on a phone the stage rail shows the current stage's name and dots for the rest", () => {
  it("other stages lose their words (their press area stays), so no two names touch", () => {
    const telefon = [...css.matchAll(/@media \(max-width: 599px\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join("\n");
    expect(telefon).toMatch(/\.dy-asama-yer \.dy-adim:not\(\.dy-simdi\) \.dy-ad\b[^{]*\{[^}]*overflow: hidden/);
    expect(telefon).toMatch(/\.dy-ad-sec\b[^{]*\{[^}]*position: absolute/);
  });
});
