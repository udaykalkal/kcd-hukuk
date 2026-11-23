import { describe, expect, it } from "vitest";
import { hucreYaz, satirlarYaz } from "./oranlar";

describe("resmi tablo", () => {
  it("returns a new table and leaves the previous one unchanged", () => {
    const bos = {};
    const ilk = hucreYaz(bos, "aautMaktu", "1,00");
    expect(ilk.aautMaktu).toBe("1,00");
    expect(bos).toEqual({});
    const iki = satirlarYaz(ilk, "yasal", [
      { gun: "01.01.2026", oran: "24" },
      { gun: "01.03.2026", oran: "30" },
    ]);
    expect(iki.yasalSatirlar).toEqual([
      { gun: "01.01.2026", oran: "24" },
      { gun: "01.03.2026", oran: "30" },
    ]);
    expect(ilk.yasalSatirlar).toBeUndefined();
  });
});
