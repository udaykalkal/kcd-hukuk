import { describe, expect, it } from "vitest";
import { beklenenOzeti } from "./beklenen";

describe("what the guard read travels with the write (PLAN 4a.3)", () => {
  it("the hash is the relay's: same value for the same cells, empty cells and trailing blanks do not count", () => {
    // the same value is asserted in hizmet/aktarici/yazmaKilidi.test.mjs
    expect(beklenenOzeti([[["Açık"]], [[2]]])).toBe("1pkppib3wtc");
    expect(beklenenOzeti([[["a", ""]], [[]]])).toBe(beklenenOzeti([[["a"]], []]));
    expect(beklenenOzeti([[["a"]]])).not.toBe(beklenenOzeti([[["b"]]]));
  });
});
