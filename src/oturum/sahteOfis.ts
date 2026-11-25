import type { Deger } from "../cekirdek/kayit";
import type { SahteSheets } from "../google/sheets.sahte";
import baglanti from "./sahteBaglanti.json";
import veri from "./sahteOfis.json";
import maliKatman from "./sahteMali.json";

interface SahteDosyaTanimi {
  ad: string;
  sekmeler: Record<string, Deger[][]>;
  idler: Record<string, number>;
}

/** The made-up office the tests and the browser journeys run on: invented people, the real binding shape (K-267). */
export const SAHTE_BAGLANTI_DOSYASI = "baglantiDosyasiId000001";

type MaliKatmani = Record<string, Record<string, Record<string, string>[]>>;

/**
 * The money layer of the made-up office: five more clients (one pair of likely duplicates, two clients that share a first word), 12 tahsilat
 * rows and 8 masraf rows shaped like the real ones: with a müvekkil number, with a name that fits one client, a name that fits two, a generic
 * word, a name that fits none, a row with no TARİH and AY "Şubat 2026", and one in dollars. Rows are keyed by heading and added under the
 * tab's own headings. Without it the Gelir and Masraf tabs are empty, which the tests that write the first row rely on.
 */
function maliKatmaniUygula(id: string, sekmeler: Record<string, Deger[][]>): Record<string, Deger[][]> {
  const katman = (maliKatman as MaliKatmani)[id];
  if (!katman) return sekmeler;
  const cikti = { ...sekmeler };
  for (const [sekme, satirlar] of Object.entries(katman)) {
    const g = sekmeler[sekme];
    const baslik = g?.[0];
    if (!g || !baslik) continue;
    cikti[sekme] = [...g, ...satirlar.map((r) => baslik.map((b) => r[String(b)] ?? ""))];
  }
  return cikti;
}

/** Fills a fake Sheets plug with the connection file, the six office workbooks and the login workbook. */
/** `haric` leaves some files out, to test a file Google cannot find; `mali` adds the money layer (the browser build has it, the tests ask for it). */
export function sahteOfisKur(f: SahteSheets, haric: readonly string[] = [], mali = false): void {
  f.dosyaKur(SAHTE_BAGLANTI_DOSYASI, "Bağlantı", baglanti as unknown as Record<string, Deger[][]>);
  for (const [id, d] of Object.entries(veri as Record<string, SahteDosyaTanimi>)) if (!haric.includes(id)) f.dosyaKur(id, d.ad, mali ? maliKatmaniUygula(id, d.sekmeler) : d.sekmeler, { sekmeIdleri: d.idler });
}

/** Puts the money layer into an office that is already made: the müvekkil, Gelir and Masraf files are made again with it. */
export function sahteMaliEkle(f: SahteSheets): SahteSheets {
  for (const [id, d] of Object.entries(veri as Record<string, SahteDosyaTanimi>)) if (id in maliKatman) f.dosyaKur(id, d.ad, maliKatmaniUygula(id, d.sekmeler), { sekmeIdleri: d.idler });
  return f;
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
