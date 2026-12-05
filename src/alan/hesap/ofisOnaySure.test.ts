import { describe, expect, it } from "vitest";
import { onayKalemleri } from "./ofisOnay";

describe("what the office is asked to confirm for the İİK deadlines", () => {
  it("states the term the law gives since 7499 (two weeks) and the cautious day the program shows; it asks no open question", () => {
    const k = onayKalemleri().find((x) => x.id === "sure:iik");
    const metin = JSON.stringify(k);
    expect(metin).toContain("iki haftadır");
    expect(metin).toContain("10. gün");
    expect(metin).not.toContain("10 gün mü 2 hafta mı");
  });
});
