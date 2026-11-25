import { describe, expect, it } from "vitest";
import { paragrafRolleri } from "./rol";

const p = (...m: string[]) => m.map((metin) => ({ metin }));

describe("paragrafRolleri", () => {
  it("a petition: court, date, parties, heading, item, body, signature", () => {
    expect(paragrafRolleri(p("İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ'NE", "23.11.2026", "DAVACI : Kurgu Ltd", "KONU : Cevap", "AÇIKLAMALAR", "1- Dava haksızdır.", "Yukarıda açıklanan nedenlerle davanın reddini arz ederim.", "Av. Ayşe Örnek"))).toEqual(["baslik", "tarih", "taraf", "taraf", "bolum", "madde", "govde", "imza"]);
  });
  it("a heading after a party line is a section", () => {
    expect(paragrafRolleri(p("DAVACI : A", "İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ'NE"))).toEqual(["taraf", "bolum"]);
  });
  it("an empty line", () => {
    expect(paragrafRolleri(p(""))).toEqual(["bos"]);
  });
  it("the attachments list after EKLER:, the closing date and names stay signature", () => {
    expect(paragrafRolleri(p("İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ'NE", "23.11.2026", "Sayın Hâkim, davanın reddini arz ederim.", "EKLER:", "1- Vekâletname", "2- Tapu kaydı", "3- Nüfus kaydı", "23.11.2026", "Av. Ayşe Örnek", "Davacı Vekili"))).toEqual(["baslik", "tarih", "govde", "bolum", "ek", "ek", "ek", "imza", "imza", "imza"]);
  });
  it("an editor heading tag makes a line a heading", () => {
    const g = { metin: "Gövde cümlesi burada biter." };
    const girdi = [g, g, g, g, g, { metin: "Sonuç ve istem", etiket: "H2" }, ...Array.from({ length: 8 }, () => g)];
    expect(paragrafRolleri(girdi)[5]).toBe("bolum");
  });

  it("a short line right after a heading is not a signature", () => {
    const r = paragrafRolleri(p("İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ'NE", "Davanın reddini arz ederim.", "SONUÇ VE İSTEM", "Davanın kabulüne karar verilsin"));
    expect(r[3]).not.toBe("imza");
  });
  it("a placeholder paragraph is not a signature", () => {
    const r = paragrafRolleri(p("İSTANBUL 3. ASLİYE HUKUK MAHKEMESİ'NE", "Davanın reddini arz ederim.", "Açıklama burada biter.", "[DOLDURULACAK: sonuç ve istem]"));
    expect(r[3]).not.toBe("imza");
  });
});
