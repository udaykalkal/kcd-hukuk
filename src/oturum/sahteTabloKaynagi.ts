import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { sheetsSahte, type SahteSheets } from "../google/sheets.sahte";
import type { KopyaSonucu, SheetsDb } from "../google/sheetsDb";
import type { TabloKaynagi, VeriKaynagi } from "./kaynakSecimi";
import { sahteOfisKur } from "./sahteOfis";

export interface SahteTabloKaynagi {
  kaynak: TabloKaynagi;
  /** The tables side and the database side, each a fake with the same made-up office; a test edits one to make a difference. */
  tablolar: SahteSheets;
  veritabani: SahteSheets;
  /** What `sec` was asked, in order. */
  secildi: VeriKaynagi[];
  /** The files `kopyala` was asked for, in order. */
  kopyalandi: string[];
  /** The next `kopyala` answers with this instead of the usual two-tab result. */
  sonrakiKopya(s: Sonuc<KopyaSonucu>): void;
}

/** A fake of the source choice for the component tests: two fake Sheets stand for the tables and the database. */
export function tabloKaynagiSahte(secili: VeriKaynagi = "tablo"): SahteTabloKaynagi {
  const tablolar = sheetsSahte();
  sahteOfisKur(tablolar);
  const db = sheetsSahte();
  sahteOfisKur(db);
  const secildi: VeriKaynagi[] = [];
  const kopyalandi: string[] = [];
  let siradaki: Sonuc<KopyaSonucu> | null = null;
  const veritabani: SheetsDb = {
    ...db,
    butcesiz: true,
    ofis: async () => red("baglanti_yok"),
    numaraAyir: async () => null,
    kopyala: async (dosya) => {
      kopyalandi.push(dosya);
      const s = siradaki ?? tamam<KopyaSonucu>({ ad: "Dosya listesi", tablolar: [{ ad: "DAVALAR", sekmeId: 1, satirSayisi: 1000, sutunSayisi: 26, doluSatir: 3, ozet: "ab" }, { ad: "İCRA", sekmeId: 2, satirSayisi: 1000, sutunSayisi: 26, doluSatir: 2, ozet: "cd" }] }); // katman: baslik-degil
      siradaki = null;
      return s;
    },
  };
  return { kaynak: { secili, sec: (k) => void secildi.push(k), tablolar, veritabani }, tablolar, veritabani: db, secildi, kopyalandi, sonrakiKopya: (s) => void (siradaki = s) };
}
