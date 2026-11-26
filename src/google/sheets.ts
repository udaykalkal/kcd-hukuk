import type { Deger } from "../cekirdek/kayit";
import type { Sonuc } from "../cekirdek/yanit";

/** One tab as the file describes it. `sekmeId` is Google's numeric sheet id. */
export interface SekmeBilgi {
  sekmeId: number;
  ad: string;
  satir: number;
  sutun: number;
}

/** A protected range of one tab. Columns are 0-based, end exclusive. */
export interface KorumaYapisi {
  aciklama: string;
  yalnizUyari: boolean;
  baslangicSutun: number;
  bitisSutun: number;
}

/** What a tab is dressed with, beyond its cells: the facts a format step is recognised by. */
export interface SekmeYapisi {
  sekmeId: number;
  ad: string;
  donukSatir: number;
  sutunSayisi: number;
  korumalar: KorumaYapisi[];
  /** Columns whose first data row has a validation, and whether it is a dropdown list. */
  dogrulamalar: { sutun: number; liste: boolean; sert: boolean }[];
  /** Number format pattern of the first data row, by column (only columns that have one). */
  bicimler: Record<number, string>;
  /** Developer metadata of this tab by key. */
  meta: Record<string, string>;
}

export interface DosyaYapisi {
  /** Developer metadata of the whole file by key (`kcd-duzen`). */
  meta: Record<string, string>;
  sekmeler: SekmeYapisi[];
}

export interface DosyaBilgi {
  ad: string;
  /** The file's own spreadsheet locale and time zone, when the service says. `tr_TR` and `Europe/Istanbul` are required. */
  locale?: string;
  saatDilimi?: string;
  sekmeler: SekmeBilgi[];
}

/**
 * The sheets plug (docs/MIMARI.md §2). Every method answers `Sonuc`; a quota or network failure is `kota` or
 * `baglanti_yok`, never a throw. `oku` returns a rectangle of cell text with trailing empty cells and rows kept
 * as the service gives them (possibly ragged); a missing cell is read as "".
 */
/**
 * What the executor's guard read right before the write: the ranges and the values found. A plug behind the relay sends
 * their hash with the write, and the relay refuses (`cakisma`) when the cells hold something else when the write's turn comes.
 */
export interface Beklenen {
  araliklar: readonly string[];
  deger: readonly (readonly (readonly Deger[])[])[];
}

export interface SheetsPlug {
  oku(dosya: string, aralik: string): Promise<Sonuc<Deger[][]>>;
  /** Several ranges of one file in one answer, in the order asked. One failed range fails the whole read. */
  okuCok(dosya: string, araliklar: readonly string[]): Promise<Sonuc<Deger[][][]>>;
  yaz(dosya: string, aralik: string, degerler: Deger[][]): Promise<Sonuc<void>>;
  /**
   * Several ranges of one file in ONE request: all of them are written or none is. The executor sends a command's cells
   * of a file this way, so a stop can never leave half a row.
   */
  yazCok(dosya: string, yazimlar: readonly { aralik: string; degerler: Deger[][] }[], beklenen?: Beklenen): Promise<Sonuc<void>>;
  bilgi(dosya: string): Promise<Sonuc<DosyaBilgi>>;
  /** Structure requests (add a tab, formatting). The request objects are the service's own shape. */
  duzenle(dosya: string, istekler: readonly object[]): Promise<Sonuc<void>>;
  /** Freeze, protection, dropdowns, number formats and metadata of every tab: what a format step is recognised by. */
  yapi(dosya: string): Promise<Sonuc<DosyaYapisi>>;
  /**
   * Optional start-up read (the database plug has it, the Google plug and the fake do not): every tab of these files in
   * ONE request. The answer is a read-only view over what that one request returned; it answers `bilgi`, `oku` and
   * `okuCok` for those files with no network, and hands everything else (and any file or tab it does not hold) to the
   * plug itself. The view is made for one start-up read and thrown away: the plug itself never serves a read from an old
   * snapshot, so a read that follows a write is always fresh. The view's own `onYukle` adds more files to a new view.
   */
  onYukle?(dosyalar: readonly string[]): Promise<Sonuc<SheetsPlug>>;
}

/** What a host gives the adapter: one function that calls a named tool of the Sheets connector. */
export type AracCagir = (arac: string, girdi: Record<string, unknown>) => Promise<unknown>;

export function hataKodu(e: unknown): "kota" | "baglanti_yok" {
  const metin = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  const kod = typeof (e as { status?: unknown })?.status === "number" ? (e as { status: number }).status : 0;
  return kod === 429 || /\b429\b|quota|rate.?limit|too many|RESOURCE_EXHAUSTED/i.test(metin) ? "kota" : "baglanti_yok";
}
