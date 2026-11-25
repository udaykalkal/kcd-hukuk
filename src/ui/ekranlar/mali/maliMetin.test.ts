import { describe, expect, it } from "vitest";
import { ayDa, ayDan, ayUc, degisimMetni, donemAdi, payMetni, sayiIyelik } from "./maliMetin";

describe("maliMetin", () => {
  it("names a period", () => {
    expect(donemAdi("buYil")).toBe("bu yıl");
    expect(donemAdi("tumu")).toBe("tüm yıllar");
  });
  it("months take the ending they are said with", () => {
    expect(ayDan("2026-10")).toBe("Ekim'den");
    expect(ayDan("2026-11")).toBe("Kasım'dan");
    expect(ayDan("2026-01")).toBe("Ocak'tan");
    expect(ayDa("2026-11")).toBe("Kasım'da");
    expect(ayDa("2026-09")).toBe("Eylül'de");
    expect(ayDa("2026-12")).toBe("Aralık'ta");
    expect(ayUc("2026-02")).toBe("Şub");
  });
  it("a count takes its possessive ending", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 20, 30, 40, 63, 90, 100].map(sayiIyelik)).toEqual(["1'i", "2'si", "3'ü", "4'ü", "5'i", "6'sı", "7'si", "8'i", "9'u", "11'i", "12'si", "20'si", "30'u", "40'ı", "63'ü", "90'ı", "100'ü"]);
  });
  it("writes a change with its arrow, and nothing when there is nothing to compare", () => {
    expect(degisimMetni(12)).toBe("▲ %12");
    expect(degisimMetni(-9)).toBe("▼ %9");
    expect(degisimMetni(0)).toBe("▲ %0");
    expect(degisimMetni(null)).toBeNull();
  });
  it("writes a share", () => {
    expect(payMetni(1234)).toBe("%12,3");
    expect(payMetni(1200)).toBe("%12");
  });
});
