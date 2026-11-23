import { describe, expect, it } from "vitest";
import { AYH_KLASOR, KCD_KLASOR, klasorYazilabilir } from "./sinir";

describe("klasorYazilabilir", () => {
  it("allows KCD and refuses AYH", () => {
    expect(klasorYazilabilir(KCD_KLASOR)).toBe(true);
    expect(klasorYazilabilir(AYH_KLASOR)).toBe(false);
  });

  it("refuses a descendant of AYH and a folder with no parent walk", () => {
    expect(klasorYazilabilir("cocuk", [AYH_KLASOR])).toBe(false);
    expect(klasorYazilabilir("torun", ["ara", AYH_KLASOR])).toBe(false);
    expect(klasorYazilabilir("cocuk", [KCD_KLASOR])).toBe(true);
    expect(klasorYazilabilir("cocuk")).toBe(false);
    expect(klasorYazilabilir("")).toBe(false);
  });
});
