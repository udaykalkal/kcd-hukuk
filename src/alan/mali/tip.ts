/**
 * What the Mali queries read. The session builds these rows from the Gelir file and the masraf ledgers (src/oturum/maliPano.ts);
 * the queries never see a sheet. Money is integer kuruş; a cell that was not read as a number is `null` and counts as nothing.
 * Dates are `YYYY-AA-GG`, or "" when the cell holds no readable date.
 */

/** Kuruş per currency code. TRY and USD are never added together. */
export type Para = Record<string, number>;

/** A row the program tied to its müvekkil by itself from an unambiguous suggestion (docs/VERITABANI.md §8.2d); the sheet holds no number for it. */
export interface OtomatikEslesme {
  yol: "kesin_oneri";
  neden: string;
}

export interface TahsilatGirdi {
  kayitNo: string;
  tarih: string;
  /** The AY cell as typed ("Şubat 2026"): the month of a row that has no TARİH. */
  ay: string;
  muvekkilNo: string;
  /** Set when `muvekkilNo` is the program's own tie, not the sheet's. */
  eslesme?: OtomatikEslesme | undefined;
  /** The MÜVEKKİL cell as typed. */
  muvekkil: string;
  dosyaNo: string;
  /** NET (TL). */
  net: number | null;
  /** BRÜT (TL). */
  brut: number | null;
  /** KDV and STOPAJ are lira columns. */
  kdv: number | null;
  stopaj: number | null;
  /** The currency code of PARA BİRİMİ ("TRY" when the cell is empty); a text the program does not know stays as typed, upper case. */
  paraBirimi: string;
  /** DÖVİZ TUTARI and DÖVİZ BRÜT: the amount in the foreign currency. */
  doviz: number | null;
  dovizBrut: number | null;
  /** The e-SMM cell as typed. */
  esmm: string;
  durum: string;
  sorumlu: string;
  aciklama: string;
  /** TÜR (Vekâlet ücreti · Arabuluculuk · …), MAKBUZ (Kesildi · Kesilmedi): columns the Gelir sheet is getting. Absent or empty until a row has a value. */
  tur?: string | undefined;
  makbuz?: string | undefined;
}

export interface AnlasmaGirdi {
  kayitNo: string;
  muvekkilNo: string;
  eslesme?: OtomatikEslesme | undefined;
  muvekkil: string;
  dosyaNo: string;
  tur: string;
  tutar: number | null;
  paraBirimi: string;
  durum: string;
  sorumlu: string;
}

export interface TaksitGirdi {
  anlasma: string;
  no: string;
  vade: string;
  tutar: number | null;
  durum: string;
  /** TAHSİLAT NO: the payment that paid it. */
  tahsilat: string;
}

export interface MasrafGirdi {
  kayitNo: string;
  tarih: string;
  muvekkilNo: string;
  eslesme?: OtomatikEslesme | undefined;
  muvekkil: string;
  dosyaNo: string;
  nevi: string;
  aciklama: string;
  /** GELİR: money the client put in (avans, a repayment). */
  gelir: number | null;
  /** GİDER: money the office paid out. */
  gider: number | null;
  durum: string;
  /** TAHSİL EDİLECEK. */
  tahsil: string;
  sorumlu: string;
  /** KATEGORİ (the column beside the free NEVİ text) and BELGE DURUMU (VAR · YOK). Absent or empty until a row has a value. */
  kategori?: string | undefined;
  belgeDurumu?: string | undefined;
  /** MAKBUZ: the address of the receipt kept in Drive, or what was typed by hand. */
  makbuz?: string | undefined;
}

export interface MuvekkilGirdi {
  no: string;
  ad: string;
  buro: readonly string[];
  sorumlu: string;
}

export interface DosyaGirdi {
  no: string;
  muvekkilNo: string;
  kapali: boolean;
}

export interface MaliGirdi {
  tahsilatlar: readonly TahsilatGirdi[];
  anlasmalar: readonly AnlasmaGirdi[];
  taksitler: readonly TaksitGirdi[];
  masraflar: readonly MasrafGirdi[];
  muvekkiller: readonly MuvekkilGirdi[];
  dosyalar: readonly DosyaGirdi[];
}

/** The period and the filters every Mali figure is cut by. `bas` and `bit` are inclusive days; none is "Tümü". */
export interface MaliSecenek {
  bas?: string;
  bit?: string;
  /** A müvekkil's büro is one of these (rows without a müvekkil are then left out). */
  buro?: readonly string[];
  /** A row's sorumlu (its own column, else its müvekkil's) is one of these. */
  sorumlu?: readonly string[];
  /** The büro switch: rows of these dosyalar (by the row's dosya, else its müvekkil) are left out; keys are `kayitAnahtari`. A row tied to neither shows only when `bagsiz`. */
  disi?: { dosya: ReadonlySet<string>; muvekkil: ReadonlySet<string>; bagsiz: boolean };
  /** Today, `YYYY-AA-GG`: the day "vadesi geçen" and "bu ay" are measured from. */
  simdi: string;
}

export interface TaksitOzeti {
  adet: number;
  tutar: Para;
}

export interface MaliOzet {
  tahsilat: { net: Para; brut: Para; kdv: Para; stopaj: Para; adet: number };
  masraf: { gider: number; yansitilan: number; tahsilEdilen: number; alinacak: number; adet: number };
  taksit: { vadesiGecen: TaksitOzeti; buAy: TaksitOzeti; acik: TaksitOzeti };
  esmmKesilmemis: TaksitOzeti;
  /** Rows whose e-SMM / MAKBUZ cell says it was issued: while none, "kesilmemiş" would only repeat the whole tahsilat. */
  esmmKesilen: number;
  eslesmemis: { adet: number; tutar: Para; masrafAdet: number; masrafGider: number };
  /** Counted rows without a readable date, whatever the period (they are inside the figures only for "Tümü"). */
  tarihsiz: { tahsilatAdet: number; tahsilat: Para; masrafAdet: number; masrafGider: number };
  /** Rows of the period that are listed but not counted (silindi, iptal, iade). */
  sayilmayan: number;
}

export interface GrupSatiri {
  anahtar: string;
  ad: string;
  /** A dosya group's müvekkil name. */
  altAd: string;
  /** The müvekkil of a dosya group. */
  muvekkilNo: string;
  tahsilat: Para;
  tahsilatAdet: number;
  masraf: number;
  yansitilan: number;
  tahsilEdilenMasraf: number;
  /** tahsilEdilenMasraf − masraf, as the ledger's own balance formula (negative: the client owes the office). */
  bakiye: number;
  acikTaksit: TaksitOzeti;
  /** The last day (or month `YYYY-AA`, for a row that has only a month) of any counted row, all time, same filters; "" when none has a date. */
  sonIslem: string;
  acikDosya: number;
  buro: readonly string[];
  sorumlu: string;
}

export interface GrupSonucu {
  satirlar: GrupSatiri[];
  /** The group of rows with no key (no müvekkil, no dosya, no sorumlu); null when empty. */
  bos: GrupSatiri | null;
  toplam: GrupSatiri;
}

export interface AyaSatiri {
  /** `YYYY-AA`. */
  ay: string;
  tahsilat: Para;
  masraf: number;
  /** The same days one year earlier. */
  onceki: { tahsilat: Para; masraf: number };
}

export type Hedef = "tahsilat" | "brut" | "kdv" | "stopaj" | "gider" | "yansitilan" | "tahsilEdilen" | "taksitGecen" | "taksitBuAy" | "taksitAcik" | "esmmKesilmemis" | "eslesmemis" | "tarihsiz" | "sayilmayan";

/** Which rows a figure stands on. Any of the cuts narrows it; `muvekkil: ""` is the rows with no müvekkil. */
export interface Secim {
  hedef: Hedef;
  muvekkil?: string;
  dosya?: string;
  ay?: string;
  kategori?: string;
  /** Only the masraf rows marked as having no document (BELGE DURUMU). */
  belgesiz?: true;
  /** Every kategori except these (the rows behind the "Diğer" bar of the kategori chart). */
  kategoriDisinda?: readonly string[];
  sorumlu?: string;
}

export interface MaliSatir {
  /** Unique within one list. */
  id: string;
  tur: "Tahsilat" | "Masraf" | "Avans" | "Taksit";
  kayitNo: string;
  /** The day, "" when the row has only a month. */
  tarih: string;
  /** The month `YYYY-AA` ("" when the row has no readable date at all). */
  ay: string;
  muvekkilNo: string;
  ad: string;
  dosyaNo: string;
  aciklama: string;
  /** The currency of `tutar`. */
  kod: string;
  /** The amount this figure counts from the row, kuruş. */
  tutar: number;
  /** Not counted (silindi, iptal, iade). */
  sayilmaz: boolean;
}
