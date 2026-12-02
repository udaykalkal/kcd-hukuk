import { describe, expect, it } from "vitest";
import { bekleyenOku } from "./oranKontrol";

describe("bekleyenOku: the shell counts what the Resmî tablolar screen calls waiting", () => {
  it("proposals and candidates wait; past-period rows are listed apart and are not counted (13, not 19)", () => {
    const govde = {
      bekleyen: 19,
      oneriler: Array.from({ length: 12 }, (_, i) => ({ i })),
      adaylar: [{ a: 1 }],
      gecmisDonemler: [{ tablo: "ticari-avans", adet: 6, satirlar: Array.from({ length: 6 }, (_, i) => ({ i })) }],
    };
    expect(bekleyenOku(govde)).toBe(13);
  });
  it("an answer that carries only a number is read as before", () => {
    expect(bekleyenOku({ bekleyen: 4 })).toBe(4);
    expect(bekleyenOku({})).toBeUndefined();
  });
});
