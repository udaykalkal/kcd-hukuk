import { describe, expect, it } from "vitest";
import { sonMetni } from "./maliDurum";

describe("sonMetni", () => {
  it("one date style: a day as GG.AA.YYYY, a month-only row as the short month and the year", () => {
    expect(sonMetni("2026-11-02")).toBe("02.11.2026");
    expect(sonMetni("2026-11")).toBe("Kas 2026");
    expect(sonMetni("2026-02")).toBe("Şub 2026");
  });
});
