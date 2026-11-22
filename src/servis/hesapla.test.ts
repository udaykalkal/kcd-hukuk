import { describe, expect, it } from "vitest";
import { hesaplaGoster } from "./hesapla";

describe("hesaplaGoster", () => {
  it("stays quiet until the lawyer types the case figure", () => {
    expect(hesaplaGoster("arabuluculuk", { tutar: "", taraf: "2" }).metin).toBe("");
    expect(hesaplaGoster("aaut", { deger: "" }).metin).toBe("");
  });

  it("names the missing tariff instead of calling a normal amount unreadable", () => {
    const sonuc = hesaplaGoster("arabuluculuk", { tutar: "250.000,00", taraf: "2" });
    expect(sonuc.ok).toBe(false);
    expect(sonuc.metin).toBe("Asgari ücreti ve nispi oranı yazın.");
    expect(hesaplaGoster("arabuluculuk", { tutar: "250.000,00", taraf: "2", asgari: "6.000,00" }).metin).toBe("nispi oranı yazın.");
    expect(sonuc.metin).not.toContain("Tutar okunamadı");
  });

  it("calculates the fee from the fields on this screen", () => {
    const sonuc = hesaplaGoster("arabuluculuk", {
      tutar: "250.000,00",
      taraf: "2",
      asgari: "6.000,00",
      oran: "6",
    });
    expect(sonuc.ok).toBe(true);
    expect(sonuc.buyuk).toBe("15.000,00 TL");
    expect(sonuc.adimlar.join(" ")).toContain("6.000,00 TL");
  });

  it("uses a number typed here even when the office table has another number", () => {
    const sonuc = hesaplaGoster(
      "aaut",
      { deger: "10.000,00", maktu: "1,00", oran: "99" },
      { aautMaktu: "20.000,00", aautOran: "6" },
    );
    expect(sonuc.buyuk).toBe("9.900,00 TL");
  });

  it("fills a blank tariff from the office table", () => {
    const sonuc = hesaplaGoster("aaut", { deger: "10.000,00" }, { aautMaktu: "20.000,00", aautOran: "6" });
    expect(sonuc.buyuk).toBe("20.000,00 TL");
  });

  it("refuses a third decimal and says how to write the amount", () => {
    expect(hesaplaGoster("asgari", { brut: "10,555" }, { asgariBrut: "1,00" }).metin).toBe(
      "Aylık brüt ücreti rakamla yazın, örnek 250.000,00",
    );
  });

  it("calculates typed interest, including a second rate period", () => {
    const elle = hesaplaGoster("faiz", {
      ana: "1.000,00",
      baslangic: "01.01.2026",
      bitis: "01.02.2026",
      tur: "elle",
      oran: "24",
    });
    expect(elle.ok).toBe(true);
    expect(elle.adimlar.join(" ")).toContain("%24");
    const yasal = hesaplaGoster(
      "faiz",
      { ana: "1.000,00", baslangic: "01.01.2026", bitis: "01.04.2026", tur: "yasal" },
      {},
      [
        { gun: "01.01.2026", oran: "24" },
        { gun: "01.03.2026", oran: "30" },
      ],
    );
    expect(yasal.ok).toBe(true);
    expect(yasal.adimlar.length).toBeGreaterThan(1);
  });
});
