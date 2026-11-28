import { describe, expect, it } from "vitest";
import { ilgiliParagraflar } from "./ilgiliParagraf";

const METIN = "DAVA: İşe iade istemi.\nİşverenin fesih bildirimi geçerli sebebe dayanmamıştır.\nYargılama giderleri davalıya aittir.";

describe("ilgiliParagraflar (publish 1.11): what the search words touch is set apart in a decision", () => {
  it("marks the paragraphs that carry the words, whatever the Turkish endings, and keeps the text whole", () => {
    const p = ilgiliParagraflar(METIN, "geçerli fesih sebebi");
    expect(p.map((x) => x.ilgili)).toEqual([false, true, false]);
    expect(p.map((x) => x.metin).join("\n")).toBe(METIN);
  });
  it("marks nothing without a real word to look for", () => {
    expect(ilgiliParagraflar(METIN, "ve de").some((x) => x.ilgili)).toBe(false);
  });
});
