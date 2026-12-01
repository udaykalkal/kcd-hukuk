import { describe, expect, it } from "vitest";
import { raporSorusu, raporYanitiCoz } from "./raporYazim";

const B = [{ id: "durum" as const, baslik: "Dosyanın durumu", metin: "Derdest.", acik: true }, { id: "para" as const, baslik: "Masraf durumu", metin: "320 TL açık", acik: false }];

describe("the report written by the AI", () => {
  it("asks with the facts of the open parts only and asks for no promises", () => {
    const s = raporSorusu(B, [["Mahkeme", "İstanbul 1. İş"]]);
    expect(s).toContain("Mahkeme: İstanbul 1. İş");
    expect(s).toContain("Derdest.");
    expect(s).not.toContain("320 TL");
    expect(s).toContain("sonuç taahhüdü verme");
  });
  it("reads the answer back part by part and leaves out what is missing", () => {
    expect(raporYanitiCoz("[DURUM]\nDosya sürüyor.\n\n**[DEGERLENDIRME]**\nSüreç olağan.")).toEqual({ durum: "Dosya sürüyor.", degerlendirme: "Süreç olağan." });
    expect(raporYanitiCoz("başlıksız metin")).toEqual({});
  });
  it("16-U-07: reads the structured @@ form first (a part may go on over several lines), and the heading alone on its line", () => {
    expect(raporYanitiCoz("@@DURUM: Dosya sürüyor.\nDuruşma yaklaşıyor.\n@@YAPILAN: Cevap verildi.\n@@SIRADAKI:\n@@DEGERLENDIRME: Süreç olağan.")).toEqual({ durum: "Dosya sürüyor.\nDuruşma yaklaşıyor.", yapilan: "Cevap verildi.", degerlendirme: "Süreç olağan." });
    expect(raporYanitiCoz("```\n@@DURUM: Derdest.\n```")).toEqual({ durum: "Derdest." });
    expect(raporYanitiCoz("@@DURUM\nDosya sürüyor.\n@@SIRADAKI\nDuruşma.")).toEqual({ durum: "Dosya sürüyor.", siradaki: "Duruşma." });
  });
  it("16-U-07: asks for the @@ lines, not for bracketed headings", () => {
    const s = raporSorusu(B);
    expect(s).toContain("@@DURUM:");
    expect(s).not.toContain("[DURUM]");
  });
});
