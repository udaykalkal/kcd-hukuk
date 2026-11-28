import { describe, expect, it } from "vitest";
import { raporTaslagi } from "./raporTaslagi";

const sure = (baslik: string, karsi: boolean) => ({ kayitNo: "S", dosya: "D-1", baslik, sonGun: "2026-12-07", guvenli: "2026-12-04", karsi, kaynak: "", durum: "yaklasan" as const, kalanGun: 9 });

describe("raporTaslagi: the client's case report", () => {
  const r = raporTaslagi({ tur: "dava", satir: { muvekkil: "Ada Ltd.", karsi: "Deniz A.Ş.", merci: "İstanbul 1. İş", esas: "2026/5", durum: "Derdest", not: "iç not" }, durusmalar: [{ tarih: "10.11.2026", sonuc: "Tanık dinlendi." }, { tarih: "12.12.2026", saat: "10:00" }, { tarih: "01.12.2026", durum: "İptal" }], sureler: [sure("Beyan süresi", false), sure("Karşı tarafın cevap süresi", true)], masrafAcigi: "320,00 TL", gun: "2026-11-28" });
  const metin = (id: string) => r.bolumler.find((b) => b.id === id)?.metin ?? "";
  it("tells what was done and what comes next, without cancelled days or the other side's periods", () => {
    expect(metin("yapilan")).toBe("10.11.2026 tarihli duruşma yapıldı. Tanık dinlendi.");
    expect(metin("siradaki")).toBe("Duruşma: 12.12.2026 saat 10:00.\nBeyan süresi: son gün 07.12.2026.");
  });
  it("leaves the assessment to the lawyer, keeps money off and takes nothing from internal notes", () => {
    expect(metin("degerlendirme")).toBe("");
    expect(r.bolumler.find((b) => b.id === "para")?.acik).toBe(false);
    expect(JSON.stringify(r)).not.toContain("iç not");
  });
});
describe("the stage cell holds office notes: they never reach the client (found on live)", () => {
  const t = (asama: string) => raporTaslagi({ tur: "dava", satir: { durum: "Karara çıktı", asama }, durusmalar: [], sureler: [], masrafAcigi: "", gun: "2026-11-28" }).bolumler[0]?.metin;
  it("writes only a known stage name, never the note, and one full stop", () => {
    expect(t("KARŞI TARAF İSTİNAF DİLEKÇESİ SUNDU.")).not.toMatch(/KARŞI TARAF|SUNDU|\.\./);
    expect(t("müvekkil ödeme yapmadı, aranacak")).toBe("Dosyanın durumu: Karara çıktı. Aşama: Karar.");
  });
});

