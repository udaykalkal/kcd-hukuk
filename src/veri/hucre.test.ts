import { describe, expect, it } from "vitest";
import { kanonik, karsilastirilir, yazilacak } from "./hucre";

describe("kanonik", () => {
  it("treats Turkish text and a number as one amount", () => {
    expect(kanonik("para", "1.250,50")).toBe(kanonik("para", 1250.5));
    expect(kanonik("para", "1250,5 TL")).toBe(kanonik("para", "1.250,50"));
    expect(kanonik("para", "1.250,51")).not.toBe(kanonik("para", "1.250,50"));
  });
  it("treats a date text and its sheet serial as one date", () => {
    expect(kanonik("tarih", "22.11.2026")).toBe(kanonik("tarih", 46348 + 0 * 1));
    expect(kanonik("tarih", "22.11.2026")).toBe(kanonik("tarih", "2026-11-22"));
    expect(kanonik("tarih", "23.11.2026")).not.toBe(kanonik("tarih", "22.11.2026"));
  });
  it("treats an empty cell, a blank and a placeholder as one empty", () => {
    for (const bos of ["", "  ", "-", "—", "N/A", null, undefined]) expect(kanonik("metin", bos as never)).toBe("");
  });
  it("compares text after trimming and NFC, and keeps case", () => {
    expect(kanonik("metin", "  Ali ")).toBe(kanonik("metin", "Ali"));
    expect(kanonik("metin", "ali")).not.toBe(kanonik("metin", "Ali"));
  });
  it("reads yes and no in all their spellings", () => {
    expect(kanonik("evetHayir", "Evet")).toBe(kanonik("evetHayir", true));
    expect(kanonik("evetHayir", "H")).toBe(kanonik("evetHayir", "Hayır"));
  });
  it("keeps an unreadable value as its own text, never equal to a readable one", () => {
    expect(kanonik("para", "çok")).toBe("m:çok");
    expect(kanonik("para", "çok")).not.toBe(kanonik("para", "0"));
  });
  it("is the same for a text with a stray space inside a multi-line cell", () => {
    expect(kanonik("metin", "a\r\nb")).toBe(kanonik("metin", "a\nb"));
  });
});

describe("karsilastirilir", () => {
  it("skips stamp, formula and derived columns", () => {
    expect(karsilastirilir("damga")).toBe(false);
    expect(karsilastirilir("formul")).toBe(false);
    expect(karsilastirilir("turetilmis")).toBe(false);
    expect(karsilastirilir("metin")).toBe(true);
    expect(karsilastirilir(undefined)).toBe(true);
  });
});

describe("yazilacak", () => {
  it("protects a text that Sheets would turn into a formula", () => {
    for (const t of ["=1+1", "+90 532", "-5", "@ali"]) expect(yazilacak("metin", t)).toBe(`'${t}`);
  });
  it("protects a text that looks like a number or a date, and a leading zero", () => {
    expect(yazilacak("telefon", "0532 111 22 33")).toBe("'0532 111 22 33");
    expect(yazilacak("metin", "12/04")).toBe("'12/04");
    expect(yazilacak("metin", "1.5")).toBe("'1.5");
    expect(yazilacak("metin", "10:30")).toBe("'10:30");
  });
  it("protects a text that looks like a yes/no", () => {
    expect(yazilacak("metin", "TRUE")).toBe("'TRUE");
  });
  it("leaves ordinary text, kayıt nos and empty alone", () => {
    expect(yazilacak("metin", "Ali Veli")).toBe("Ali Veli");
    expect(yazilacak("kayitNo", "D-0118")).toBe("D-0118");
    expect(yazilacak("metin", "")).toBe("");
    expect(yazilacak("bag:M", "M-0007; M-0008")).toBe("M-0007; M-0008");
  });
  it("leaves numbers, dates and money as the planner built them", () => {
    expect(yazilacak("para", "250.000,00")).toBe("250.000,00");
    expect(yazilacak("tarih", "22.11.2026")).toBe("22.11.2026");
    expect(yazilacak("para", 1250.5)).toBe(1250.5);
  });
  it("treats an unknown type as text, the safe side", () => {
    expect(yazilacak(undefined, "=A1")).toBe("'=A1");
  });
});
