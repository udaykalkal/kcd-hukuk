import { describe, expect, it } from "vitest";
import { hesapBaglami } from "../alan/dosya/sorguHesapBaglami";
import type { OfisFotografi } from "../alan/dosya/sorgular";
import { sheetsSahte } from "../google/sheets.sahte";
import { SAHTE_DOSYA, sahteOfisKur } from "./sahteOfis";

/** The made-up rows of the calculator screens (show layer): the file's expense rows and debtor payments reach the calculators. */
async function foto(): Promise<OfisFotografi> {
  const f = sheetsSahte();
  sahteOfisKur(f, [], true, new Date(2026, 11, 2));
  const oku = async (dosya: string, sekme: string) => {
    const r = await f.okuCok(dosya, [`'${sekme}'!A1:BZ300`]);
    return (r.ok ? (r.deger[0] ?? []) : []) as unknown[][];
  };
  const d = SAHTE_DOSYA;
  return {
    davalar: await oku(d.dosya ?? "", "DAVALAR"),
    icra: await oku(d.dosya ?? "", "İCRA"), // katman: baslik-degil
    sorusturma: [],
    arabuluculuk: [],
    muvekkiller: await oku(d.muvekkil ?? "", "MÜVEKKİLLER"), // katman: baslik-degil
    durusmalar: [],
    emekli: new Set(),
    masrafYillari: [2026],
    bitenDurusmalar: [],
    masraf: await oku(d.masraf ?? "", "MASRAF DEFTERİ"), // katman: baslik-degil
    notlar: await oku(d.uygulama ?? "", "NOTLAR"),
    tebligatlar: await oku(d.uygulama ?? "", "TEBLİGAT"), // katman: baslik-degil
  } as unknown as OfisFotografi;
}

describe("20-K-17: the made-up rows of the calculator screens", () => {
  it("İ-0002: the icra masrafı and the tebligat gideri are offered to icra-dosya as a list; the two debtor payments to icra-dosya, faiz-kismi and tahsil-harci", async () => {
    const f = await foto();
    const dosya = hesapBaglami(f, "İ-0002", "icra-dosya");
    const masraf = dosya.oneriler.find((o) => o.alan === "masraf");
    expect(masraf?.tur).toBe("liste");
    expect(masraf?.satirlar?.map((s) => s.kayitNo).sort()).toEqual(["X-0101", "X-0102"]);
    expect(masraf?.satirlar?.every((s) => s.tutar !== null && s.tarih !== "")).toBe(true);
    for (const id of ["icra-dosya", "faiz-kismi", "tahsil-harci"]) {
      const odemeler = hesapBaglami(f, "İ-0002", id).oneriler.flatMap((o) => o.satirlar ?? []).filter((s) => ["N-0201", "N-0202"].includes(s.kayitNo));
      expect(odemeler.map((s) => s.kayitNo).sort(), id).toEqual(["N-0201", "N-0202"]);
    }
  });

  it("D-0007: the harç row is offered to harc, and its tebligat row exists", async () => {
    const f = await foto();
    const harc = hesapBaglami(f, "D-0007", "harc");
    expect(harc.oneriler.flatMap((o) => o.satirlar ?? []).map((s) => s.kayitNo)).toContain("X-0103");
    expect(JSON.stringify(f.tebligatlar)).toContain("D-0007");
  });

  it("the base office the journeys use is not touched (no show layer, no made-up rows)", async () => {
    const f = sheetsSahte();
    sahteOfisKur(f, [], true);
    expect(JSON.stringify(await f.okuCok(SAHTE_DOSYA.masraf ?? "", ["'MASRAF DEFTERİ'!A1:Z50"]))).not.toContain("X-0101");
    expect(JSON.stringify(await f.okuCok(SAHTE_DOSYA.uygulama ?? "", ["'NOTLAR'!A1:Z50"]))).not.toContain("N-0201");
  });
});
