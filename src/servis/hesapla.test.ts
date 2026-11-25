import { describe, expect, it } from "vitest";
import { hesaplaGoster } from "./hesapla";

describe("hesaplaGoster", () => {
  it("stays quiet until the lawyer types the case figure", () => {
    expect(hesaplaGoster("bilirkisi", { saat: "" }).metin).toBe("");
    expect(hesaplaGoster("asgari", { brut: "" }).metin).toBe("");
  });

  it("names the missing tariff instead of calling a normal amount unreadable", () => {
    expect(hesaplaGoster("bilirkisi", { saat: "6" }).metin).toBe("Taban ücreti ve saat ücretini yazın.");
    expect(hesaplaGoster("bilirkisi", { saat: "6", taban: "1.000,00" }).metin).toBe("saat ücretini yazın.");
  });

  it("calculates the fee from the fields on this screen", () => {
    const sonuc = hesaplaGoster("bilirkisi", { saat: "6", taban: "1.000,00", saatUcreti: "200,00" });
    expect(sonuc.ok).toBe(true);
    expect(sonuc.buyuk).toBe("2.200,00 TL");
  });

  it("uses a number typed here even when the office table has another number", () => {
    const sonuc = hesaplaGoster("bilirkisi", { saat: "6", taban: "1.000,00", saatUcreti: "200,00" }, { blkTaban: "5,00", blkSaat: "5,00" });
    expect(sonuc.buyuk).toBe("2.200,00 TL");
  });

  it("fills a blank tariff from the office table", () => {
    const sonuc = hesaplaGoster("bilirkisi", { saat: "6" }, { blkTaban: "1.000,00", blkSaat: "200,00" });
    expect(sonuc.buyuk).toBe("2.200,00 TL");
  });

  it("refuses a third decimal and says how to write the amount", () => {
    expect(hesaplaGoster("asgari", { brut: "10,555" }, { asgariBrut: "1,00" }).metin).toBe(
      "Aylık brüt ücreti rakamla yazın, örnek 250.000,00",
    );
  });
});
