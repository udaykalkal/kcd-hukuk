import { describe, expect, it } from "vitest";
import { baslikNorm, hucreBos } from "./metin";

describe("baslikNorm", () => {
  it("folds Turkish letters and punctuation into one key", () => {
    expect(baslikNorm("E-POSTA")).toBe("E POSTA");
    expect(baslikNorm("E POSTA")).toBe("E POSTA");
    expect(baslikNorm("LEHE / ALEYHE")).toBe("LEHE ALEYHE");
    expect(baslikNorm("  Müvekkil   no ")).toBe("MUVEKKIL NO");
    expect(baslikNorm("İcra dairesi")).toBe("ICRA DAIRESI");
  });
});

describe("hucreBos", () => {
  it("treats placeholders as empty and keeps a real dash inside a word", () => {
    expect(hucreBos("")).toBe(true);
    expect(hucreBos("  —  ")).toBe(true);
    expect(hucreBos("n/a")).toBe(true);
    expect(hucreBos("#N/A")).toBe(true);
    expect(hucreBos("K-1")).toBe(false);
  });
});
