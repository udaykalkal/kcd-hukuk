import { describe, expect, it } from "vitest";
import { bugunuBol } from "./bol";
import type { Satir } from "./sorgular";

const x = (kayitNo: string, tur: Satir["tur"], saat: string, p: Partial<Satir> = {}): Satir => ({ tur, saat, baslik: kayitNo, alt: "", sorumlu: "AY", acil: "", kayitNo, ...p });
const an = (s: string) => new Date(`${s}:00+03:00`);

describe("bugunuBol", () => {
  const gun = "2026-11-25";
  const satirlar = [
    x("E-1", "durusma", "10:35", { sonucGirilmeli: true }),
    x("E-2", "durusma", "12:00", { sonucGirilmeli: true }),
    x("G-1", "gorev", "11:00"),
    x("E-3", "durusma", "16:00", { sonucGirilmeli: true }),
    x("E-4", "durusma", "09:00", { sonucGirilmeli: false }),
    x("G-2", "arabuluculuk", "10:00", { sonucGirilmeli: true }),
    x("E-5", "durusma", "", { sonucGirilmeli: true }),
  ];
  it("at 15:00 the passed hearings without a result wait; tasks, later hours, finished and hourless rows are 'Sırada'", () => {
    const { bekleyen, sirada } = bugunuBol(satirlar, gun, an("2026-11-25T15:00"));
    expect(bekleyen.map((r) => r.kayitNo)).toEqual(["E-1", "E-2"]);
    expect(sirada.map((r) => r.kayitNo)).toEqual(["G-1", "E-3", "E-4", "G-2", "E-5"]);
  });
  it("early in the morning nothing waits", () => {
    expect(bugunuBol(satirlar, gun, an("2026-11-25T08:00")).bekleyen).toEqual([]);
  });
});
