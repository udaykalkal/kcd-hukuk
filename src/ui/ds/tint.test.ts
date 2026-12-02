import { describe, expect, it } from "vitest";
import { KISI_TINTLERI, TINT_AILELERI, tintOf, tintSinifi } from "./tint";

describe("tintOf", () => {
  it("gives the same person the same tint every time, whatever else changes", () => {
    for (const id of ["musteri-0007", "av.deniz@kcd.test", "K-0001", "çiğdem"]) {
      const ilk = tintOf(id);
      for (let i = 0; i < 5; i += 1) expect(tintOf(id)).toBe(ilk);
    }
  });

  it("never gives a person or a client orange, red or grey (those are for states)", () => {
    for (let i = 0; i < 500; i += 1) expect(["orange", "red", "grey"]).not.toContain(tintOf(`kisi-${i}`));
  });

  it("uses all five calm families over a few hundred ids, none of them rarely", () => {
    const say: Record<string, number> = {};
    for (let i = 0; i < 500; i += 1) say[tintOf(`M-${i}`)] = (say[tintOf(`M-${i}`)] ?? 0) + 1;
    expect(Object.keys(say).sort()).toEqual([...KISI_TINTLERI].sort());
    for (const n of Object.values(say)) expect(n).toBeGreaterThan(40);
  });

  it("names the eight families of tokens.css and a class for each", () => {
    expect(TINT_AILELERI).toEqual(["blue", "green", "orange", "purple", "teal", "pink", "red", "grey"]);
    expect(tintSinifi("teal")).toBe("tn tn-teal");
  });
});
