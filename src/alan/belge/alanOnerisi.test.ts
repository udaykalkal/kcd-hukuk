import { describe, expect, it } from "vitest";
import { ALAN_ONERISI_CIKTI, alanOnerisiOku } from "./alanOnerisi";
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


describe("alanOnerisiOku reads every form (16-K1-10, E17)", () => {
  const BEKLENEN = { metin: "Haklı fesih nedeniyle", gerekce: "Fesih bildirimi, ikinci madde" };
  it("bare JSON, fenced JSON, the @@ form, and the @@ form with inner quotes", () => {
    const json = JSON.stringify({ durum: "oner", metin: "Haklı fesih nedeniyle", gerekce: "Fesih bildirimi, ikinci madde" });
    expect(alanOnerisiOku(json)).toEqual(BEKLENEN);
    expect(alanOnerisiOku("```json\n" + json + "\n```")).toEqual(BEKLENEN);
    expect(alanOnerisiOku("@@DURUM: oner\n@@METIN: Haklı fesih nedeniyle\n@@GEREKCE: Fesih bildirimi, ikinci madde")).toEqual(BEKLENEN);
    expect(alanOnerisiOku('@@DURUM: oner\n@@METIN: "haklı fesih" nedeniyle\n@@GEREKCE: Fesih bildirimi')).toEqual({ metin: '"haklı fesih" nedeniyle', gerekce: "Fesih bildirimi" });
  });
  it("the Turkish spelling of the tag names counts (@@GEREKÇE), a record header is allowed, prose around is ignored", () => {
    expect(alanOnerisiOku("Tamam.\n@@KAYIT\n@@DURUM: oner\n@@METIN: on beş gün\n@@GEREKÇE: üçüncü madde")).toEqual({ metin: "on beş gün", gerekce: "üçüncü madde" });
  });
  it("a missing fact and a bad value still stop, in the @@ form too", () => {
    expect(() => alanOnerisiOku("@@DURUM: eksik\n@@GEREKCE: Süre belirtilmemiş.")).toThrow("Süre belirtilmemiş.");
    expect(() => alanOnerisiOku("@@DURUM: oner\n@@METIN: {{a}}\n@@GEREKCE: x")).toThrow();
    expect(() => alanOnerisiOku("@@DURUM: oner\n@@METIN: 15 gün")).toThrow("gerekçesi eksik");
  });
  it("the request asks for the @@ lines", () => {
    expect(ALAN_ONERISI_CIKTI).toContain("@@DURUM");
    expect(ALAN_ONERISI_CIKTI).toContain("@@METIN");
  });
});
