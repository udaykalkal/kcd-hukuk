import type { Deger } from "../cekirdek/kayit";
import { SAHTE_YAPI } from "../cekirdek/yapi";
import { sekmeAdi, sutunAd } from "../google/a1";
import type { SheetsPlug } from "../google/sheets";
import type { SheetsDb } from "../google/sheetsDb";

/**
 * Where the program reads and writes the office's tables (docs/VERITABANI.md §8.6): the Google Sheets themselves
 * (`tablo`, the default) or the copy kept in the office database (`veritabani`). A setting of this device, read once at
 * start-up; changing it reloads the page. Nothing is copied or lost by switching: both places keep what they hold.
 */
export type VeriKaynagi = "tablo" | "veritabani";

export const KAYNAK_ANAHTARI = "kcd2:kaynak";

interface Depo {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

/**
 * The choice of this device. In the fake build an address that carries `kaynak` (tablo or veritabani) sets it; the published page ignores it.
 */
export function kaynakOku(depo: Depo | null, adres = ""): VeriKaynagi {
  // The address switch exists only in the fake build and the tests: a link must never change a lawyer's data source (audit M-07/L-09).
  const istenen = SAHTE_YAPI ? new URLSearchParams(adres).get("kaynak") : null; // `adres` is the address's query part
  if (istenen === "tablo" || istenen === "veritabani") {
    kaynakYaz(depo, istenen);
    return istenen;
  }
  try {
    return depo?.getItem(KAYNAK_ANAHTARI) === "veritabani" ? "veritabani" : "tablo";
  } catch {
    return "tablo";
  }
}

export function kaynakYaz(depo: Depo | null, k: VeriKaynagi): void {
  try {
    depo?.setItem(KAYNAK_ANAHTARI, k);
  } catch {
    /* a closed store keeps the default */
  }
}

/** What Ayarlar › Yönetim needs: the chosen source, its switch, and the two plugs side by side for copying and comparing. */
export interface TabloKaynagi {
  secili: VeriKaynagi;
  /** Keeps the choice on this device; the caller reloads the page. */
  sec(k: VeriKaynagi): void;
  /** The Google Sheets side. */
  tablolar: SheetsPlug;
  /** The database side, with its copy-in. */
  veritabani: SheetsDb;
}

export interface TabloFarki {
  /** Cells compared. */
  sayi: number;
  esit: boolean;
  /** The first cell that differs, in the words of the sheet: tab and cell name (`B14`). */
  ilkFark?: { sekme: string; hucre: string; tablolarda: string; veritabaninda: string };
}

const metin = (d: Deger | undefined): string => (d === undefined || d === null ? "" : String(d));

/** Reads a whole tab through both plugs and says whether every cell is the same, or where the first one differs. */
export async function tabloKarsilastir(tablolar: SheetsPlug, veritabani: SheetsPlug, dosya: string, sekme: string): Promise<{ ok: true; fark: TabloFarki } | { ok: false }> {
  const aralik = sekmeAdi(sekme);
  const [a, b] = [await tablolar.oku(dosya, aralik), await veritabani.oku(dosya, aralik)];
  if (!a.ok || !b.ok) return { ok: false };
  const satir = Math.max(a.deger.length, b.deger.length);
  let sayi = 0;
  for (let r = 0; r < satir; r++) {
    const genislik = Math.max(a.deger[r]?.length ?? 0, b.deger[r]?.length ?? 0);
    for (let c = 0; c < genislik; c++) {
      const [x, y] = [metin(a.deger[r]?.[c]), metin(b.deger[r]?.[c])];
      if (x === "" && y === "") continue;
      sayi++;
      if (x !== y) return { ok: true, fark: { sayi, esit: false, ilkFark: { sekme, hucre: `${sutunAd(c + 1)}${r + 1}`, tablolarda: x, veritabaninda: y } } };
    }
  }
  return { ok: true, fark: { sayi, esit: true } };
}
