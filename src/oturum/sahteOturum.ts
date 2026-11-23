import { depoSahte, type SahteDepo } from "../google/depo.sahte";
import { sheetsSahte, type SahteSheets } from "../google/sheets.sahte";
import { oturumKur, type Oturum } from "./oturum";
import { sahteOfisKur } from "./sahteOfis";

export interface SahteOturum {
  oturum: Oturum;
  sheets: SahteSheets;
  depo: SahteDepo;
}

/**
 * A session over the made-up office and fake plugs: for component tests and the fake build of the browser
 * journeys. `kaynakYok` is a page nobody can serve Sheets to; `haric` leaves files out of the office.
 */
export function sahteOturum(secenek: { kaynakYok?: boolean; haric?: readonly string[] } = {}): SahteOturum {
  const sheets = sheetsSahte();
  sahteOfisKur(sheets, secenek.haric ?? []);
  const depo = depoSahte();
  let n = 0;
  const oturum = oturumKur({ depo, sheets: async () => (secenek.kaynakYok ? null : sheets), simdi: () => new Date("2026-11-23T07:00:00Z"), uuid: () => `u${++n}` });
  return { oturum, sheets, depo };
}
