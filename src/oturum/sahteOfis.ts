import type { Deger } from "../cekirdek/kayit";
import type { SahteSheets } from "../google/sheets.sahte";
import veri from "./sahteOfis.json";

interface SahteDosyaTanimi {
  ad: string;
  sekmeler: Record<string, Deger[][]>;
  idler: Record<string, number>;
}

/** The made-up office the tests and the browser journeys run on: invented people, the real binding shape (K-267). */
export const SAHTE_BAGLANTI_DOSYASI = "baglantiDosyasiId000001";

/** Fills a fake Sheets plug with the connection file, the six office workbooks and the login workbook. */
/** `haric` leaves some files out, to test a file Google cannot find. */
export function sahteOfisKur(f: SahteSheets, haric: readonly string[] = []): void {
  for (const [id, d] of Object.entries(veri as Record<string, SahteDosyaTanimi>)) if (!haric.includes(id)) f.dosyaKur(id, d.ad, d.sekmeler, { sekmeIdleri: d.idler });
}
