import { describe, expect, it } from "vitest";
import { vekaletDurumu, vekaletler, vekaletUyarilari } from "./sorguVekalet";

const a = { "vekalet.M-0001": [{ tarih: "2025-01-10", noter: "Beşiktaş 1.", yevmiye: "12", yetkiler: ["Sulh"], sonGun: "2026-12-10", not: "" }], "vekalet.M-0002": [{ tarih: "2024-01-01", noter: "", yevmiye: "", yetkiler: [], sonGun: "", not: "" }, { tarih: "2023-01-01", noter: "", yevmiye: "", yetkiler: [], sonGun: "2026-11-01", not: "" }], baska: "x" };

describe("powers of attorney (publish 3.4)", () => {
  it("reads a client's list, empty for anything else", () => {
    expect(vekaletler(a["vekalet.M-0001"])).toHaveLength(1);
    expect(vekaletler("x")).toEqual([]);
  });
  it("warns for those that end within 30 days or have ended, soonest first; one without an end never warns", () => {
    expect(vekaletUyarilari(a, "2026-11-29").map((u) => [u.muvekkil, u.kalan])).toEqual([["M-0002", -28], ["M-0001", 11]]);
    expect(vekaletUyarilari(a, "2026-10-01").map((u) => u.muvekkil)).toEqual([]);
  });
  it("the state of one: no end or a far end is Geçerli, 30 days or fewer Yaklaşıyor, past Bitti", () => {
    expect(vekaletDurumu("", "2026-12-03")).toEqual({ ad: "Geçerli", ton: "green", kalan: null });
    expect(vekaletDurumu("2027-06-01", "2026-12-03").ad).toBe("Geçerli");
    expect(vekaletDurumu("2027-01-02", "2026-12-03")).toMatchObject({ ad: "Yaklaşıyor", ton: "orange", kalan: 30 });
    expect(vekaletDurumu("2027-01-03", "2026-12-03").ad).toBe("Geçerli");
    expect(vekaletDurumu("2026-12-03", "2026-12-03").ad).toBe("Yaklaşıyor");
    expect(vekaletDurumu("2026-12-02", "2026-12-03")).toMatchObject({ ad: "Bitti", ton: "red", kalan: -1 });
  });
});
