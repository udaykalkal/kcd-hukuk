import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(__dirname, "../../gorunum/asistan.css"), "utf8");

describe("19-AS-03: the Asistan page is one centred column", () => {
  it("is at most 680 px wide, centred in the middle while empty", () => {
    expect(css).toMatch(/\.as-main\.as-main \{ max-width: 680px; \}/);
    expect(css).toMatch(/\.as-msgs:has\(> \.as-start\) \{[^}]*justify-content: center/);
    expect(css).toMatch(/\.as3-hello\.as-start\.as-start \{[^}]*max-width: 680px/);
  });
});
