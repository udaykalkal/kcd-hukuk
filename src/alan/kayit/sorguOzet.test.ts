import { describe, expect, it } from "vitest";
import { dosyaOzeti } from "./sorguOzet";

const BASLIK = ["KCD NO", "DOSYA NO", "ÖZET", "DÜZENLEYEN", "TARİH"];

describe("dosyaOzeti", () => {
  it("returns the saved summary of the dosya with its author and time", () => {
    const grid = [BASLIK, ["OZ-D-0118", "D-0118", "İlk satır\nİkinci satır", "AY", "23.11.2026 10:30"], ["OZ-D-0200", "D-0200", "Başka", "GC", "01.11.2026 09:00"]];
    expect(dosyaOzeti(grid, "D-0118")).toEqual({ metin: "İlk satır\nİkinci satır", duzenleyen: "AY", tarih: "23.11.2026 10:30" });
  });
  it("is null when the grid is missing, has no row for the dosya, or the text is empty", () => {
    expect(dosyaOzeti(undefined, "D-0118")).toBeNull();
    expect(dosyaOzeti([BASLIK], "D-0118")).toBeNull();
    expect(dosyaOzeti([BASLIK, ["OZ-D-0200", "D-0200", "Başka", "GC", ""]], "D-0118")).toBeNull();
    expect(dosyaOzeti([BASLIK, ["OZ-D-0118", "D-0118", "   ", "AY", ""]], "D-0118")).toBeNull();
  });
  it("skips a notice row above the headings and a retired number", () => {
    const grid = [["Bu satır bir uyarıdır"], BASLIK, ["OZ-D-0118", "D-0118", "Metin", "AY", "x"]];
    expect(dosyaOzeti(grid, "D-0118")?.metin).toBe("Metin");
    expect(dosyaOzeti(grid, "D-0118", ["OZ-D-0118"])).toBeNull();
  });
});
