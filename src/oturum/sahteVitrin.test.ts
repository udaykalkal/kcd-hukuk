import { describe, expect, it } from "vitest";
import { sheetsSahte } from "../google/sheets.sahte";
import { SAHTE_DOSYA, sahteOfisKur } from "./sahteOfis";

/** The show layer of the made-up office (`?sahte=vitrin`): a full week to look at, dated from today. */
describe("the made-up office with its show layer", () => {
  it("adds dated hearings, tasks and deadlines relative to today, and widens a tab that has only its key heading", async () => {
    const f = sheetsSahte();
    sahteOfisKur(f, [], true, new Date(2026, 10, 25));
    const d = await f.okuCok(SAHTE_DOSYA.durusma ?? "", ["'DURUŞMALAR'!A1:Z50"]);
    const durusma = JSON.stringify(d);
    expect(durusma).toContain("25.11.2026");
    expect(durusma).toContain("26.11.2026");
    expect(durusma).toContain("23.11.2026");
    const g = JSON.stringify(await f.okuCok(SAHTE_DOSYA.uygulama ?? "", ["'GÖREVLER'!A1:Z50"]));
    expect(g).toContain("2026-11-26");
    const icra = JSON.stringify(await f.okuCok(SAHTE_DOSYA.dosya ?? "", ["'İCRA'!A1:Z50"]));
    expect(icra).toContain("MÜVEKKİL");
    expect(icra).toContain("Yıldız Tekstil");
  });

  it("is absent without a date: the office the journeys rely on stays as it was", async () => {
    const f = sheetsSahte();
    sahteOfisKur(f, [], true);
    expect(JSON.stringify(await f.okuCok(SAHTE_DOSYA.dosya ?? "", ["'DAVALAR'!A1:Z50"]))).not.toContain("D-0003");
  });

  it("2.16: gives D-0001 one record of every kind, a second file D-0007 and a dated severance-ceiling table", async () => {
    const f = sheetsSahte();
    sahteOfisKur(f, [], true, new Date(2026, 10, 25));
    const oku = async (dosya: string, aralik: string) => JSON.stringify(await f.okuCok(SAHTE_DOSYA[dosya] ?? "", [aralik]));
    expect(await oku("durusma", "'BİTEN 2026'!A1:Z50")).toContain("Bilirkişi raporu beklenmek üzere ertelendi");
    const sureler = await oku("uygulama", "'SÜRELER'!A1:Z50");
    expect(sureler).toContain("Cevaba cevap dilekçesi");
    expect(sureler).toContain("Yapıldı");
    expect(await oku("uygulama", "'GÖREVLER'!A1:Z50")).toContain("Bilirkişi ücretini yatır");
    expect(await oku("uygulama", "'NOTLAR'!A1:Z50")).toContain("Müvekkil bilirkişi raporuna itiraz");
    expect(await oku("uygulama", "'BELGE KAYITLARI'!A1:Z50")).toContain("Cevap dilekçesi taslağı");
    expect(await oku("uygulama", "'TEBLİGAT'!A1:Z50")).toContain("Cevap dilekçesi tebliği");
    expect(await oku("dosya", "'DAVALAR'!A1:Z50")).toContain("D-0007");
    // an enforcement file with a takip date and a claim, for the calculator opened from a file
    expect(await oku("dosya", "'İCRA'!A1:Z50")).toContain("250.000,00 TL");
    // the notice line of the notes tab stays above its headings
    expect(await oku("uygulama", "'NOTLAR'!A1:A2")).toContain("KVKK uyarısı");
  });

  it("2.16: the show layer's extra records are absent from the plain made-up office", async () => {
    const f = sheetsSahte();
    sahteOfisKur(f, [], true);
    expect(await f.okuCok(SAHTE_DOSYA.uygulama ?? "", ["'NOTLAR'!A1:Z50"]).then((x) => JSON.stringify(x))).not.toContain("N-0101");
  });
});
