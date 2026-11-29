import { expect, it } from "vitest";
import { alanOnerisiOku } from "./alanOnerisi";
it("allows only a reasoned single-slot proposal and keeps missing facts out of the document", () => {
  const cevap = (durum: string, metin: string, gerekce: string) => JSON.stringify({ durum, metin, gerekce });
  expect(alanOnerisiOku(cevap("oner", "15 gün", "Teklifin üçüncü maddesi"))).toEqual({
    metin: "15 gün",
    gerekce: "Teklifin üçüncü maddesi",
  });
  expect(() => alanOnerisiOku(cevap("eksik", "", "Süre belirtilmemiş."))).toThrow("Süre belirtilmemiş.");
  for (const v of [
    "yarım",
    cevap("oner", "ilk\nikinci", "Kaynak"),
    cevap("oner", "{{a}}", "x"),
    cevap("oner", "15 gün", ""),
  ])
    expect(() => alanOnerisiOku(v)).toThrow();
});
