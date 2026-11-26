import { describe, expect, it } from "vitest";
import { googleAdresi } from "./adres";
import { klasorAdresi } from "../ui/ekranlar/dosya/DriveListesi";

/** L-04: a link built from a sheet cell may only lead to a Google address over https. */
describe("googleAdresi", () => {
  it("lets Drive, Docs and Sheets links through", () => {
    for (const ok of ["https://drive.google.com/drive/folders/1AbC_defGHIjklmnop", "https://docs.google.com/spreadsheets/d/x/edit", "https://docs.google.com/document/d/x"]) expect(googleAdresi(ok), ok).toBe(ok);
  });
  it("refuses every other host, plain http, look-alikes, userinfo and script addresses", () => {
    for (const kotu of ["https://evil.example/login", "http://drive.google.com/x", "https://drive.google.com.evil.example/x", "https://evildrive.google.com.tr/x", "https://user:pw@drive.google.com/x", "javascript:alert(1)", "data:text/html,x", "//drive.google.com/x", "", "bozuk"]) expect(googleAdresi(kotu), kotu).toBeNull();
  });
});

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
