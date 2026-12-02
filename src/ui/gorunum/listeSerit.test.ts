import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("19-F2 item 3: list pages say a state once", () => {
  it("the Dosyalar legend and rails are hidden, Müvekkiller keeps its own", () => {
    const css = readFileSync(new URL("./liste.css", import.meta.url), "utf8");
    expect(css).toContain('.page.dl2:has(> .tabs[role="tablist"]) .dl2-aciklama { display: none; }');
    expect(css).not.toMatch(/\.page\.dl2 \.dl2-aciklama \{ display: none/);
  });
});
