import { describe, expect, it } from "vitest";
import { belgeBasligi, belgeGunu, belgeMeta } from "./belgeBaslik";

describe("belgeBasligi", () => {
  it("drops the date, the dosya part, the version and the extension", () => {
    expect(belgeBasligi("2026-11-25 Deneme Müvekkil 2026-1 Biçim denemesi v2.docx", "Deneme Müvekkil")).toBe("Biçim denemesi");
  });
  it("a client written in another case or cut short still goes", () => {
    expect(belgeBasligi("2026-11-25 Ahmet Yılmaz 2026-77 Cevap dilekçesi v1.docx", "AHMET YILMAZ ANONİM")).toBe("Cevap dilekçesi");
  });
  it("a plain name keeps its words", () => {
    expect(belgeBasligi("Cevap v1.docx")).toBe("Cevap");
    expect(belgeBasligi("İhtarname v1.pdf", "")).toBe("İhtarname");
  });
  it("falls back to the name without date and extension when nothing is left", () => {
    expect(belgeBasligi("2026-11-25 Deneme Müvekkil v1.docx", "Deneme Müvekkil")).toBe("Deneme Müvekkil");
  });
  it("a draft title with no extension is unchanged", () => {
    expect(belgeBasligi("Cevap dilekçesi")).toBe("Cevap dilekçesi");
  });
});

describe("belgeMeta", () => {
  it("is dosya · v2 · day", () => {
    expect(belgeMeta({ ad: "x v2.docx", dosyaEtiketi: "D-0001", surum: 2, neZaman: "25.11.2026 14:05" })).toEqual(["D-0001", "v2", "25.11.2026"]);
  });
  it("leaves out what the row lacks and reads the day from the file name", () => {
    expect(belgeMeta({ ad: "2026-11-25 A B.docx", dosyaEtiketi: "Dosyasız", surum: null, neZaman: "" })).toEqual(["Dosyasız", "25.11.2026"]);
    expect(belgeGunu("Cevap v1.docx", "")).toBe("");
  });
});
