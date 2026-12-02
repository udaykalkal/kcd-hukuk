import { describe, expect, it } from "vitest";
import { girilmediOzeti } from "./tabloSatiri";

const s = (ad: string, var_: boolean, salt = false) => ({ ad, var: var_, salt });

describe("2.20.1: N tablo girilmedi is the number of rows that carry Girilmedi", () => {
  const satirlar = [s("yasal-faiz", true), s("tufe", false), s("yi-ufe", false), s("kamu-mevduat-faizi", false), s("ticari-avans", false), s("adli-tatil", true, true)];
  it("the price indices count (the owner saw TÜFE and Yİ-ÜFE marked and the head said fewer)", () => {
    const o = girilmediOzeti(satirlar, new Map());
    expect(o.adlar).toEqual(["tufe", "yi-ufe", "kamu-mevduat-faizi", "ticari-avans"]);
    expect(o.metin).toBe("4 tablo girilmedi");
  });
  it("a table that waits for a proposal carries the proposal's capsule, not Girilmedi, and is not counted", () => {
    const o = girilmediOzeti(satirlar, new Map([["ticari-avans", 2]]));
    expect(o.adlar).toEqual(["tufe", "yi-ufe", "kamu-mevduat-faizi"]);
    expect(o.metin).toBe("3 tablo girilmedi");
  });
  it("nothing entered at all: the head says so once and no row carries the capsule", () => {
    const o = girilmediOzeti([s("a", false), s("b", false), s("c", true, true)], new Map());
    expect(o).toEqual({ hic: true, adlar: [], metin: "Hiçbir tablo girilmedi" });
  });
  it("everything entered: no head line", () => {
    expect(girilmediOzeti([s("a", true)], new Map()).metin).toBe("");
  });
});
