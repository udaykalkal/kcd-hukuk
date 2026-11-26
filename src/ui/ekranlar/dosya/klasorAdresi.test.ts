import { describe, expect, it } from "vitest";
import { klasorAdresi } from "./DriveListesi";

/** L-04 */
describe("klasorAdresi", () => {
  it("opens a Google link as it is and builds the address from a bare id", () => {
    expect(klasorAdresi("https://drive.google.com/drive/folders/1AbC_defGHIjklmnop")).toBe("https://drive.google.com/drive/folders/1AbC_defGHIjklmnop");
    expect(klasorAdresi("1AbC_defGHIjklmnop")).toBe("https://drive.google.com/drive/folders/1AbC_defGHIjklmnop");
  });
  it("never leads to another site, whatever the cell holds", () => {
    for (const hucre of ["https://evil.example/phish", "http://evil.example/phish", "javascript:alert(1)"]) {
      const a = klasorAdresi(hucre);
      expect(new URL(a).hostname, hucre).toBe("drive.google.com");
      expect(a, hucre).not.toContain("evil.example/");
    }
  });
});
