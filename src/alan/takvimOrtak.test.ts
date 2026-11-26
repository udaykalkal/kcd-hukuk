import { describe, expect, it } from "vitest";
import { TUR_SIRASI } from "./takvim/ogeler";
import { RENK } from "./takvimOrtak";

describe("calendar colour map (U9)", () => {
  it("gives each kind the nearest Google Calendar colour of its app tone", () => {
    // Duruşma Deniz → Basil, Süre Kiremit → Tangerine, Görev Kum → Banana, Toplantı Gök → Peacock, Arabuluculuk Gül → Flamingo
    expect(RENK).toMatchObject({ durusma: "10", sure: "6", gorev: "5", toplanti: "7", arabuluculuk: "4" });
  });
  it("uses no colour twice", () => {
    const ids = Object.values(RENK);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("every kind the calendar page draws has its Google colour", () => {
    for (const tur of TUR_SIRASI) expect(Object.keys(RENK)).toContain(tur);
  });
});
