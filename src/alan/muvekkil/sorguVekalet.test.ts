import { describe, expect, it } from "vitest";
import { vekaletler, vekaletUyarilari } from "./sorguVekalet";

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
});
