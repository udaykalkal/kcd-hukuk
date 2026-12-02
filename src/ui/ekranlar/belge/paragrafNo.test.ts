import { describe, expect, it } from "vitest";
import { paragrafNolari } from "./paragrafNo";

describe("20-UA-02 paragraph numbers", () => {
  it("counts the paragraphs that carry words, from 1; an empty or blank line has none", () => {
    const p = [{ id: "a", metin: "Mahkeme" }, { id: "b", metin: "" }, { id: "c", metin: "    " }, { id: "d", metin: "Konu" }, { id: "e", metin: "Açıklamalar" }];
    expect(paragrafNolari(p)).toEqual([{ id: "a", no: 1 }, { id: "d", no: 2 }, { id: "e", no: 3 }]);
    expect(paragrafNolari([])).toEqual([]);
  });
});
