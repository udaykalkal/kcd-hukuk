import { describe, expect, it } from "vitest";
import { katla } from "./katla";

describe("katla: the one Turkish folding helper", () => {
  it("flattens Turkish letters and lower-cases, keeping the length", () => {
    expect(katla("İSTANBUL ÇAĞRI Şİşli ÖĞÜT ığ")).toBe("istanbul cagri sisli ogut ig");
    expect(katla("Çağrı")).toHaveLength("Çağrı".length);
  });
  it("folds the circumflex letters of legal Turkish", () => {
    expect(katla("hukûk Hâkim")).toBe("hukuk hakim");
  });
});
