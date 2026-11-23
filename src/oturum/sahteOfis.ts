import type { Deger } from "../cekirdek/kayit";
import type { SahteSheets } from "../google/sheets.sahte";
import baglanti from "./sahteBaglanti.json";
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
  f.dosyaKur(SAHTE_BAGLANTI_DOSYASI, "Bağlantı", baglanti as unknown as Record<string, Deger[][]>);
  for (const [id, d] of Object.entries(veri as Record<string, SahteDosyaTanimi>)) if (!haric.includes(id)) f.dosyaKur(id, d.ad, d.sekmeler, { sekmeIdleri: d.idler });
}

/** The fake office's files by role, so a test or a journey can leave one out. */
export const SAHTE_DOSYA: Readonly<Record<string, string>> = {
  muvekkil: "muvekkilListesiId00001",
  dosya: "dosyaListesiId0000001",
  durusma: "durusmaListesiId000001",
  uygulama: "uygulamaKayitlariId0001",
  gelir: "gelirTablosuId00000001",
  masraf: "masraf2026DefteriId0001",
};
