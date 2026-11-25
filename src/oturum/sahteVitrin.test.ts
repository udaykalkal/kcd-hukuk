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
});
