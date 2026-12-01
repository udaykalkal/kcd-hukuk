import { describe, expect, it } from "vitest";
import { sheetsSahte } from "../google/sheets.sahte";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA, sahteOfisKur } from "./sahteOfis";
import { sahteModel } from "./sahteModel";
import { sahteBelgeler, SAHTE_D7_KLASOR, SAHTE_SABLON_KLASOR } from "./sahteBelgeler";

describe("18-SON-01: the made-up office's Drive records (show layer only)", () => {
  it("D-0007 carries its Drive folder and the office has a template folder only in the show layer", async () => {
    const vitrinli = sheetsSahte();
    sahteOfisKur(vitrinli, [], true, new Date(2026, 10, 25));
    const dava = JSON.stringify(await vitrinli.okuCok(SAHTE_DOSYA.dosya ?? "", ["'DAVALAR'!A1:Z50"]));
    expect(dava).toContain(SAHTE_D7_KLASOR);
    const bag = JSON.stringify(await vitrinli.okuCok(SAHTE_BAGLANTI_DOSYASI, ["'KLASÖRLER'!A1:E50"]));
    expect(bag).toContain(SAHTE_SABLON_KLASOR);
    const sade = sheetsSahte();
    sahteOfisKur(sade, [], true);
    expect(JSON.stringify(await sade.okuCok(SAHTE_BAGLANTI_DOSYASI, ["'KLASÖRLER'!A1:E50"]))).not.toContain(SAHTE_SABLON_KLASOR);
  });
  it("the folder holds three readable documents and a sub-folder with the Tebligat", async () => {
    const k = sahteBelgeler();
    const s = await k.liste(SAHTE_D7_KLASOR);
    expect(s.ok).toBe(true);
    if (!s.ok) return;
    expect(s.deger.ogeler.map((o) => o.ad)).toEqual(expect.arrayContaining(["Dava dilekçesi.pdf", "Cevap dilekçesi.pdf", "Bilirkişi raporu.pdf"]));
    const alt = s.deger.ogeler.find((o) => o.tur === "klasor");
    expect(alt).toBeDefined();
    const a = await k.liste(alt?.id ?? "");
    expect(a.ok && a.deger.ogeler.map((o) => o.ad)).toEqual(["Tebligat.pdf"]);
    for (const o of s.deger.ogeler.filter((x) => x.tur === "dosya")) {
      const m = await k.metin(o.id);
      expect(m.ok && m.deger.metin.length > 300).toBe(true);
    }
  });
  it("the template folder holds the Word and the UDF template", async () => {
    const s = await sahteBelgeler().liste(SAHTE_SABLON_KLASOR);
    expect(s.ok && s.deger.ogeler.map((o) => o.ad).sort()).toEqual(["Cevap dilekçesi şablonu.docx", "Vekalet_sablonu.udf"]);
  });
  it("the made-up model lists dated lines for the dates job, so 'Süre olarak ekle' can be looked at", async () => {
    const y = await sahteModel.sample("Okunan belgelerdeki tüm tarihleri, tebliğ günlerini ve süre ifadelerini çıkar.", { modelTier: "x" });
    expect(y.text.match(/\d{2}\.\d{2}\.\d{4}/g)).toHaveLength(3);
  });
});
