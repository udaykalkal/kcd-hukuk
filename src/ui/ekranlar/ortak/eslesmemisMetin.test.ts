import { describe, expect, it } from "vitest";
import { yerMetni } from "./eslesmemisMetin";

describe("yerMetni", () => {
  it("says where a row is in plain words", () => {
    expect(yerMetni({ sekme: "KCD Tahsilatlar", satir: 93 })).toBe("Tahsilatlar, 93. kayıt");
    expect(yerMetni({ sekme: "MASRAF DEFTERİ", satir: 7 })).toBe("Masraf defteri, 7. kayıt");
  });
});
