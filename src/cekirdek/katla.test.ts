import { describe, expect, it } from "vitest";
import { katla, yerleriBul } from "./katla";

describe("katla: the one Turkish folding helper", () => {
  it("flattens Turkish letters and lower-cases, keeping the length", () => {
    expect(katla("İSTANBUL ÇAĞRI Şİşli ÖĞÜT ığ")).toBe("istanbul cagri sisli ogut ig");
    expect(katla("Çağrı")).toHaveLength("Çağrı".length);
  });
  it("folds the circumflex letters of legal Turkish", () => {
    expect(katla("hukûk Hâkim")).toBe("hukuk hakim");
  });
});

describe("yerleriBul: finding a word in a text", () => {
  it("finds it whatever its capitals, by Turkish rules, and gives places in the text as written", () => {
    expect(yerleriBul("İHTİYATİ tedbir; ihtiyati haciz", "ihtiyati")).toEqual([{ bas: 0, son: 8 }, { bas: 17, son: 25 }]);
    expect(yerleriBul("IŞIK ve ışık", "ışık")).toHaveLength(2);
    expect(yerleriBul("Kira, KİRA", "KİRA")).toHaveLength(2);
    expect(yerleriBul("𝔸 İtiraz", "itiraz")).toEqual([{ bas: 3, son: 9 }]);
  });
  it("counts places that do not overlap and finds nothing for a blank", () => {
    expect(yerleriBul("aaaa", "aa")).toEqual([{ bas: 0, son: 2 }, { bas: 2, son: 4 }]);
    expect(yerleriBul("metin (1)", "(1)")).toEqual([{ bas: 6, son: 9 }]);
    expect(yerleriBul("metin", "  ")).toEqual([]);
  });
});
