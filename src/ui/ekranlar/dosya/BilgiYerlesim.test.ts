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
