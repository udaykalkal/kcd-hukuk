import { describe, expect, it } from "vitest";
import { ayOku, ayinSonGunu, donemBul } from "./donem";

describe("ayOku: a month typed in a month column", () => {
  it.each([
    ["Şubat 2026", "2026-02"],
    ["ŞUBAT 2026", "2026-02"],
    ["şubat 2026", "2026-02"],
    ["Haziran 2026", "2026-06"],
    ["Şubat 26", "2026-02"],
    ["Ağustos 2025", "2025-08"],
    ["02.2026", "2026-02"],
    ["2.2026", "2026-02"],
    ["2026-02", "2026-02"],
    ["Eki 2025", "2025-10"],
    ["subat 2026", "2026-02"],
    ["EYLÜL 2025", "2025-09"],
    ["2/2026", "2026-02"],
  ])("%s -> %s", (ham, beklenen) => expect(ayOku(ham)).toBe(beklenen));
  it.each(["", "Zzz 2026", "Şubat", "13.2026", "2026", "2026-13"])("%s is not a month", (ham) => expect(ayOku(ham)).toBeNull());
});

describe("donemBul", () => {
  it("the date decides; the month only fills in when there is no date", () => {
    expect(donemBul("2026-03-05", "Şubat 2026")).toMatchObject({ donem: "2026-03", ayDonemi: "2026-02", uyusmuyor: true });
    expect(donemBul("2026-02-05", "Şubat 2026")).toMatchObject({ donem: "2026-02", uyusmuyor: false });
    expect(donemBul(undefined, "Şubat 2026")).toMatchObject({ donem: "2026-02", sadeceAy: true });
    expect(donemBul(undefined, "Zzz 2026")).toMatchObject({ ayMetni: "Zzz 2026" });
    expect(donemBul(undefined, "")).toEqual({ uyusmuyor: false, sadeceAy: false });
  });
});

describe("ayinSonGunu", () => {
  it("knows the last day of a month, leap years included", () => {
    expect(ayinSonGunu("2026-02")).toBe("2026-02-28");
    expect(ayinSonGunu("2028-02")).toBe("2028-02-29");
    expect(ayinSonGunu("2026-12")).toBe("2026-12-31");
  });
});
