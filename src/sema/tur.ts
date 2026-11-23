import { baslikNorm } from "../cekirdek/metin";
import type { AlanBaslik } from "./baslik";
import { ANLASMA_ALAN, TAHSILAT_ALAN, TAKSIT_ALAN } from "./gelir";
import { BELGE_ALAN, EMSAL_ALAN, ETKINLIK_ALAN, GOREV_ALAN, HATA_ALAN, NOT_ALAN, OZET_ALAN, SURE_ALAN, TEBLIGAT_ALAN, YAZISMA_ALAN } from "./kayitlar";
import { ARABULUCULUK_ALAN, DAVA_ALAN, DURUSMA_ALAN, ICRA_ALAN, MUVEKKIL_ALAN, SORUSTURMA_ALAN } from "./listeler";
import { AYAR_ALAN, EKIP_ALAN } from "./baglanti";
import { MASRAF_DEFTER_ALAN } from "./masraf";
import { SILINEN_ALAN, SILINEN_GELIR_ALAN } from "./silinen";

/** How a tab of a given kind is read. `ham` tabs (grids, formula views) are kept as cells and not turned into records. */
export interface TurTanimi {
  alanlar: readonly AlanBaslik[];
  /** `false` for an append-only log, where a kayıt no may repeat. */
  tekil: boolean;
  /** For a tab with no kayıt no of its own: the two fields that make the key. */
  bilesik?: readonly [string, string];
}

const T = (alanlar: readonly AlanBaslik[], tekil = true, bilesik?: readonly [string, string]): TurTanimi => (bilesik ? { alanlar, tekil, bilesik } : { alanlar, tekil });

/** Tab kind word (folded, spaces as `_`) → schema. A kind not listed here is kept as raw cells. */
export const TUR_TANIMI: Readonly<Record<string, TurTanimi>> = {
  DAVALAR: T(DAVA_ALAN),
  ICRA: T(ICRA_ALAN),
  SORUSTURMA: T(SORUSTURMA_ALAN),
  ARABULUCULUK: T(ARABULUCULUK_ALAN),
  DURUSMALAR: T(DURUSMA_ALAN),
  BITEN: T(DURUSMA_ALAN),
  MUVEKKILLER: T(MUVEKKIL_ALAN),
  GOREVLER: T(GOREV_ALAN),
  NOTLAR: T(NOT_ALAN),
  SURELER: T(SURE_ALAN),
  TEBLIGAT: T(TEBLIGAT_ALAN),
  OZET: T(OZET_ALAN),
  ETKINLIK: T(ETKINLIK_ALAN, false),
  EMSALLER: T(EMSAL_ALAN),
  BELGE_KAYITLARI: T(BELGE_ALAN),
  YAZISMALAR: T(YAZISMA_ALAN),
  HATALAR: T(HATA_ALAN, false),
  SILINENLER: T(SILINEN_ALAN, false),
  TAHSILAT: T(TAHSILAT_ALAN),
  ANLASMA: T(ANLASMA_ALAN),
  TAKSITLER: T(TAKSIT_ALAN, true, ["anlasma", "taksit"]),
  MASRAF_DEFTERI: T(MASRAF_DEFTER_ALAN),
  AYARLAR: T(AYAR_ALAN),
  EKIP: T(EKIP_ALAN),
};

const GELIR_SILINEN: TurTanimi = T(SILINEN_GELIR_ALAN, false);

/** The schema of a tab kind in a file. The Gelir file's removal log has its own privacy marks (ÖZET holds the amount). */
export function turTanimiAl(rol: string, tur: string): TurTanimi | null {
  if (rol === "gelir" && tur === "SILINENLER") return GELIR_SILINEN;
  return TUR_TANIMI[tur] ?? null;
}

export interface GelirSekme {
  sekmeId: number;
  ad: string;
  tur: string;
}

/**
 * The Gelir tabs bind themselves by title (docs/sozlesme/gelir.md): a four-digit year is a month grid,
 * `<büro> Tahsilatlar`, `<büro> Anlaşmalar`, TAKSİTLER and SİLİNENLER are the ledgers. Any other tab is ignored.
 */
export function gelirSekmeleri(sekmeler: readonly { sekmeId: number; ad: string }[], anaBuro: string): GelirSekme[] {
  const tahsilat = baslikNorm(`${anaBuro} Tahsilatlar`);
  const anlasma = baslikNorm(`${anaBuro} Anlaşmalar`);
  const cikti: GelirSekme[] = [];
  for (const s of sekmeler) {
    const n = baslikNorm(s.ad);
    let tur: string | null = null;
    if (/^\d{4}$/.test(n)) tur = "AY_TABLOSU";
    else if (n === tahsilat) tur = "TAHSILAT";
    else if (n === anlasma) tur = "ANLASMA";
    else if (n === "TAKSITLER") tur = "TAKSITLER";
    else if (n === "SILINENLER") tur = "SILINENLER";
    if (tur) cikti.push({ sekmeId: s.sekmeId, ad: s.ad, tur });
  }
  return cikti;
}

/** The tab kinds of a masraf file that are not an old client tab (helper tabs, the ledger, the removal log). */
export const MASRAF_YARDIMCI: ReadonlySet<string> = new Set(["MASRAF_DEFTERI", "MUVEKKIL_BAKIYELERI", "MUVEKKIL_EKSTRESI", "MUTABAKAT", "SILINENLER"]);

/** Tab kind words the session and the screens look up by name. */
export const TUR = {
  dava: "DAVALAR",
  icra: "ICRA",
  sorusturma: "SORUSTURMA",
  arabuluculuk: "ARABULUCULUK",
  muvekkil: "MUVEKKILLER",
  durusma: "DURUSMALAR",
  biten: "BITEN",
  sure: "SURELER",
  etkinlik: "ETKINLIK",
  tahsilat: "TAHSILAT",
  anlasma: "ANLASMA",
  taksit: "TAKSITLER",
  yazisma: "YAZISMALAR",
  belge: "BELGE_KAYITLARI",
  ozet: "OZET",
  hata: "HATALAR",
  tebligat: "TEBLIGAT",
  gorev: "GOREVLER",
  not: "NOTLAR",
  emsal: "EMSALLER",
  masraf: "MASRAF_DEFTERI",
  silinen: "SILINENLER",
  ayar: "AYARLAR",
  ekip: "EKIP",
} as const;
