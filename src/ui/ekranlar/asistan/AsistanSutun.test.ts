import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(__dirname, "../../gorunum/asistan.css"), "utf8");

describe("19-AS-03: the Asistan page is one column", () => {
  it("is at most 680 px wide and centred in a conversation; the first screen (2.22.3) is a centred column with one left edge inside it", () => {
    expect(css).toMatch(/\.as-main\.as-main \{ max-width: 680px; \}/);
    expect(css).toMatch(/\.as-msgs:has\(> \.as-start\) \{[^}]*justify-content: flex-start/);
    expect(css).toMatch(/\.as3-hello\.as-start\.as-start \{[^}]*max-width: 760px;[^}]*margin: 0 auto/); // owner, 03.12: the box sits in the middle
  });
});

describe("2.22.3: the “Web’de ara” switch is seen to be on", () => {
  it("its pressed look is stronger than the quiet button it is built on", () => {
    expect(css).toMatch(/\.bst-denetim \.btn\.bst-web\[aria-pressed="true"\] \{[^}]*background: var\(--accent-wash\)[^}]*color: var\(--accent\)/);
  });
});

describe("19-F1-05: the paragraph tools never hang outside the paper", () => {
  it("has no rule that moves .bw-yan to the right of its box", () => {
    const b = readFileSync(resolve(__dirname, "../../gorunum/belge.css"), "utf8");
    expect(b).not.toMatch(/\.bw-yan \{[^}]*left: calc\(100% \+/);
  });
});

import { oncelikSirasi } from "./Besteci";
describe("19-AS-01 order: the task that carries a reason leads the ＋ list", () => {
  it("puts reasons first and keeps the given order inside each group", () => {
    const l = [{ is: "ozetle", neden: "" }, { is: "dilekce", neden: "son gün 09.12.2026" }, { is: "takvim", neden: "" }];
    expect(oncelikSirasi(l).map((x) => x.is)).toEqual(["dilekce", "ozetle", "takvim"]);
  });
});
