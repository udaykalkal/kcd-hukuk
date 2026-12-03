import { describe, expect, it } from "vitest";
import { bosGunEtiketi, bosGunGrupla, gunBasHarfi } from "./bosGunler";

const g = (gun: string, dolu: boolean) => ({ gun, dolu });
// 03.12.2026 is a Thursday
const HAFTA = [g("2026-12-03", false), g("2026-12-04", true), g("2026-12-05", false), g("2026-12-06", false), g("2026-12-07", false), g("2026-12-08", true), g("2026-12-09", false)];

describe("2.22.1: empty days of Bugün", () => {
  it("a day with work keeps its block; consecutive empty days merge into one row; today stands alone even when empty", () => {
    expect(bosGunGrupla(HAFTA, "2026-12-03")).toEqual([
      { tur: "bugunBos", gun: "2026-12-03" },
      { tur: "gun", gun: "2026-12-04" },
      { tur: "bos", gunler: ["2026-12-05", "2026-12-06", "2026-12-07"] },
      { tur: "gun", gun: "2026-12-08" },
      { tur: "bos", gunler: ["2026-12-09"] },
    ]);
  });
  it("today with work is a plain block; empty days next to an empty today do not merge into it", () => {
    expect(bosGunGrupla([g("2026-12-03", true), g("2026-12-04", false)], "2026-12-03")).toEqual([{ tur: "gun", gun: "2026-12-03" }, { tur: "bos", gunler: ["2026-12-04"] }]);
    expect(bosGunGrupla([g("2026-12-03", false), g("2026-12-04", false), g("2026-12-05", false)], "2026-12-03")).toEqual([{ tur: "bugunBos", gun: "2026-12-03" }, { tur: "bos", gunler: ["2026-12-04", "2026-12-05"] }]);
  });
  it("the label: a range of one month, a single day, a range across months; today's own row", () => {
    expect(bosGunEtiketi({ tur: "bos", gunler: ["2026-12-05", "2026-12-06", "2026-12-07"] })).toBe("5–7 Aralık · boş");
    expect(bosGunEtiketi({ tur: "bos", gunler: ["2026-12-06"] })).toBe("Pazar 6 Aralık · boş");
    expect(bosGunEtiketi({ tur: "bos", gunler: ["2026-11-30", "2026-12-01"] })).toBe("30 Kasım – 1 Aralık · boş");
    expect(bosGunEtiketi({ tur: "bugunBos", gun: "2026-12-03" })).toBe("Bugün · Perşembe 3 Aralık · iş yok");
  });
  it("the weekday initials of the strip: P S Ç P C C P from Monday", () => {
    expect(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"].map(gunBasHarfi)).toEqual(["P", "S", "Ç", "P", "C", "C", "P"]);
  });
});
