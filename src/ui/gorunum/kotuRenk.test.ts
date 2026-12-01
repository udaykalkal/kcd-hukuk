import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./components.css", import.meta.url), "utf8");

describe("plain .bad is red (2.5)", () => {
  it("a bare p, span, div or small with class bad takes the bad colour; the compound rules stay", () => {
    expect(css).toMatch(/:where\(p, span, div, small\)\.bad\s*\{\s*color:\s*var\(--bad\);?\s*\}/);
    expect(css).toContain(".chip.bad {");
    expect(css).toContain(".dot.bad {");
  });
});
