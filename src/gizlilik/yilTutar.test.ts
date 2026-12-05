import { describe, expect, it } from "vitest";
import type { Kurus } from "../cekirdek/para";
import { hazirla } from "./hazirla";

/** What reaches the model of a document's text when the office has a fee of this many lira. */
function giden(metin: string, lira: number): string {
  const s = hazirla({ is: "cevap", soru: "Özetle", belgeler: [{ id: "d1", ad: "Not.pdf", metin, isaretli: true }], gizlenecekTutarlar: [(lira * 100) as Kurus], simdi: "23.11.2026 10:00", kim: "AY" });
  if (!s.ok) throw new Error(s.kod);
  return s.deger.govde.istem;
}

describe("a fee that reads like a year does not eat the years and case numbers", () => {
  it.each([
    "2026 yılı kira bedeli incelendi.",
    "Sözleşme 2026 yılında yenilendi.",
    "Dosya 2026/145 E. sayılıdır.",
    "Karar 145/2026 sayılıdır.",
    "Aralık 2026 döneminde ödeme yapılmadı.",
    "1 Ocak 2026 tarihinden itibaren geçerlidir.",
  ])("%s", (metin) => {
    expect(giden(metin, 2026)).toContain(metin);
  });
});

describe("the same figure as money is still hidden", () => {
  it.each([
    "Vekâlet ücreti: 2000",
    "Ücret TL 2000 dir.",
    "Ücret ₺2000 olarak kararlaştırıldı.",
    "Ücret 2000,- TL.",
    "Ücret 2000 TL.",
    "Ücret 2.000 TL.",
    "Ücret 2000 lira, 2026 yılında ödenecek.",
    "Kalan 2000 henüz ödenmedi.",
    "Ücret 2000/ay olarak belirlendi.",
    "Ücret 2000'dir.",
    "Yıllık 2000 yıllık ödenir.",
  ])("%s", (metin) => {
    const g = giden(metin, 2000);
    expect(g).toContain("[TUTAR-1]");
    expect(g).not.toMatch(/(?<![\d/])2\.?000(?!\d)/);
  });

  it("a year beside a currency is money, whatever else is written", () => {
    expect(giden("2026 yılı ücreti 2026 TL olarak belirlendi.", 2026)).toContain("2026 yılı ücreti [TUTAR-1] TL");
  });

  it("a figure that is no year is hidden everywhere, as before", () => {
    expect(giden("Dosya 4500/12 ve 4500 yılı", 4500)).not.toContain("4500");
  });
});
