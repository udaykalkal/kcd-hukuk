import { describe, expect, it } from "vitest";
import { sablonAdi } from "./sablonAdi";

describe("19-SON-03: a template's name as a lawyer reads it", () => {
  it("no file ending, Turkish capitals, the known i / ı slips mended", () => {
    expect(sablonAdi("Işe ıade dava dilekçesı.udf")).toBe("İşe iade dava dilekçesi");
    expect(sablonAdi("ise iade dava dilekçesi.docx")).toBe("İse iade dava dilekçesi");
    expect(sablonAdi("işe iade ihtarname.DOCX")).toBe("İşe iade ihtarname");
    expect(sablonAdi("Kira_tahliye_dilekçesi.txt")).toBe("Kira tahliye dilekçesi");
  });
  it("a name in capitals only becomes a sentence; ordinary words are left alone", () => {
    expect(sablonAdi("İCRA TAKİP TALEBİ.udf")).toBe("İcra takip talebi");
    expect(sablonAdi("Islah dilekçesi.udf")).toBe("Islah dilekçesi");
    expect(sablonAdi("Vekaletname")).toBe("Vekaletname");
  });
});
