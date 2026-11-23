import type { SutunBicimi } from "../sema/duzen";
import type { SekmeYapisi } from "../google/sheets";

/** The service's number-format words for each column kind (docs/sozlesme/genel.md §10.1). */
const BICIM: Record<SutunBicimi, { type: string; pattern: string }> = {
  metin: { type: "TEXT", pattern: "@" }, // katman: baslik-degil
  tarih: { type: "DATE", pattern: "dd.mm.yyyy" }, // katman: baslik-degil
  para: { type: "NUMBER", pattern: "#,##0.00" }, // katman: baslik-degil
  sayi: { type: "NUMBER", pattern: "0" }, // katman: baslik-degil
  tarihSaat: { type: "DATE_TIME", pattern: "dd.mm.yyyy hh:mm" }, // katman: baslik-degil
};

export function bicimDesen(b: SutunBicimi): string {
  return BICIM[b].pattern;
}

/** The sheets plug's own words, in one place. Every request here is one the service documents. */
export const istek = {
  baslikYaz(sekmeId: number, satir: number, sutun: number, metinler: readonly string[]): object {
    return { updateCells: { start: { sheetId: sekmeId, rowIndex: satir - 1, columnIndex: sutun }, rows: [{ values: metinler.map((m) => ({ userEnteredValue: { stringValue: m } })) }], fields: "userEnteredValue" } };
  },
  hucreYaz(sekmeId: number, satir: number, sutun: number, metin: string): object {
    return istek.baslikYaz(sekmeId, satir, sutun, [metin]);
  },
  sutunUzat(sekmeId: number, adet: number): object {
    return { appendDimension: { sheetId: sekmeId, dimension: "COLUMNS", length: adet } }; // katman: baslik-degil
  },
  bicim(sekmeId: number, ilkVeriSatiri: number, sutun: number, b: SutunBicimi): object {
    return { repeatCell: { range: { sheetId: sekmeId, startRowIndex: ilkVeriSatiri - 1, startColumnIndex: sutun, endColumnIndex: sutun + 1 }, cell: { userEnteredFormat: { numberFormat: BICIM[b] } }, fields: "userEnteredFormat.numberFormat" } };
  },
  acilirListe(sekmeId: number, ilkVeriSatiri: number, sutun: number, liste: readonly string[], sert: boolean): object {
    return { setDataValidation: { range: { sheetId: sekmeId, startRowIndex: ilkVeriSatiri - 1, startColumnIndex: sutun, endColumnIndex: sutun + 1 }, rule: { condition: { type: "ONE_OF_LIST", values: liste.map((v) => ({ userEnteredValue: v })) }, strict: sert, showCustomUi: true } } }; // katman: baslik-degil
  },
  koruma(sekmeId: number, sutun: number, aciklama: string): object {
    return { addProtectedRange: { protectedRange: { range: { sheetId: sekmeId, startColumnIndex: sutun, endColumnIndex: sutun + 1 }, description: aciklama, warningOnly: true } } };
  },
  sabitle(sekmeId: number, satir: number): object {
    return { updateSheetProperties: { properties: { sheetId: sekmeId, gridProperties: { frozenRowCount: satir } }, fields: "gridProperties.frozenRowCount" } };
  },
  sekmeEkle(sekmeId: number, ad: string): object {
    return { addSheet: { properties: { sheetId: sekmeId, title: ad, gridProperties: { frozenRowCount: 1 } } } };
  },
  metaOlustur(anahtar: string, deger: string, sekmeId?: number): object {
    return { createDeveloperMetadata: { developerMetadata: { metadataKey: anahtar, metadataValue: deger, location: sekmeId === undefined ? { spreadsheet: true } : { sheetId: sekmeId }, visibility: "DOCUMENT" } } }; // katman: baslik-degil
  },
  metaGuncelle(anahtar: string, deger: string): object {
    return { updateDeveloperMetadata: { dataFilters: [{ developerMetadataLookup: { metadataKey: anahtar, locationType: "SPREADSHEET" } }], developerMetadata: { metadataValue: deger }, fields: "metadataValue" } }; // katman: baslik-degil
  },
};

export const DUZEN_ANAHTARI = "kcd-duzen";
export const SEKME_ANAHTARI = "kcd-sekme";

export function koruAciklamasi(adimId: string): string {
  return `${DUZEN_ANAHTARI}: ${adimId}`;
}

export function sekmeIsareti(y: SekmeYapisi): string | null {
  const ham = y.meta[SEKME_ANAHTARI];
  if (!ham) return null;
  try {
    const rol = (JSON.parse(ham) as { rol?: unknown }).rol;
    return typeof rol === "string" ? rol : null;
  } catch {
    return null;
  }
}

/** The record in `kcd-duzen`: `{"v":1,"adim":["id@rol", …]}`. Unreadable text is an empty record. */
export function kaydiOku(ham: string | undefined): string[] {
  if (!ham) return [];
  try {
    const a = (JSON.parse(ham) as { adim?: unknown }).adim;
    return Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function kaydiYaz(birimler: Iterable<string>): string {
  return JSON.stringify({ v: 1, adim: [...new Set(birimler)].sort() });
}
