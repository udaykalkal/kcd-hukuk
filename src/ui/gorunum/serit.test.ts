import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("19-F2-03 a rail only when it says something the row does not", () => {
  it("Ayarlar rows carry no rail (2.21.1: nor its space, so the text starts on the card edge) and the no-rail class is defined for every list", () => {
    expect(readFileSync(new URL("./ayarlar.css", import.meta.url), "utf8")).toMatch(/\.ayar \.set-body \.ls-cubuk \{ display: none; \}/);
    expect(readFileSync(new URL("./liste.css", import.meta.url), "utf8")).toMatch(/\.ls\.ls-serit-yok \.ls-cubuk \{ display: none; \}/);
  });
});

describe("Bugün tiles on a phone", () => {
  it("hide the breakdown line", () => {
    expect(readFileSync(new URL("./liste.css", import.meta.url), "utf8")).toMatch(/@media \(max-width: 599px\) \{\n  \.bugun \.rk-alt \{ display: none; \}/);
  });
});
