import { describe, expect, it } from "vitest";
import { belgeOlarakAcilabilir, kagitBasligiVar, kartOzeti } from "./yanitYeri";

describe("where an answer can go", () => {
  it("a short plain answer cannot become a paper; a paper job's answer always can", () => {
    expect(belgeOlarakAcilabilir("Zamanaşımı beş yıldır.", false)).toBe(false);
    expect(belgeOlarakAcilabilir("Kısa.", true)).toBe(true);
  });
  it("an answer of 250 characters or more can, whatever the job was", () => {
    expect(belgeOlarakAcilabilir("a ".repeat(124), false)).toBe(false);
    expect(belgeOlarakAcilabilir("a".repeat(250), false)).toBe(true);
  });
  it("a paper's headings make it openable even when short", () => {
    expect(kagitBasligiVar("SAYIN İSTANBUL 3. ASLİYE HUKUK MAHKEMESİNE\n\nDAVACI : Ali")).toBe(true);
    expect(belgeOlarakAcilabilir("AÇIKLAMALAR\n1. Kısa.", false)).toBe(true);
    expect(kagitBasligiVar("Cevap: süre iki haftadır.")).toBe(false);
  });
  it("the card shows the first line as the title and the next lines", () => {
    const k = kartOzeti("Başlık\n\nBir\nİki\nÜç\nDört\nBeş\nAlt\nYedi", 3);
    expect(k).toEqual({ baslik: "Başlık", satirlar: ["Bir", "İki", "Üç"], kalan: 4 });
  });
});
