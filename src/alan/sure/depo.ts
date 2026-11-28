import type { Birim, TebligTuru } from "../../cekirdek/sure";

export interface Yerler {
  kayitlarDosya: string;
  sureler: number;
  tebligat: number;
  listeDosya: string;
  davalar: number;
  icra: number;
  baglantiDosya: string;
  ayarlar: number;
}

export interface DosyaSatiri {
  kayitNo: string;
  tur: "dava" | "icra" | "sorusturma" | "arabuluculuk";
  muvekkil: string;
  ad: string;
  sureliIs: string;
  davaTuru: string;
  konu: string;
  sifat: string;
  /** The file's responsible lawyer: a new deadline goes to them unless another is picked. */
  sorumlu?: string;
}

export interface SureSatiri {
  kayitNo: string;
  dosya: string;
  baslik: string;
  baslangic: string;
  sonGun: string;
  guvenli: string;
  dayanak: string;
  durum: string;
  sorumlu: string;
  onaylayan: string;
  onayTarihi: string;
  kaynak: string;
  kural: string;
  karsi: string;
  sureKaynagi: string;
  kim: string;
  neZaman: string;
  neden: string;
  uyap: string;
  tamamlayan: string;
  tamamlanma: string;
  tebligat: TebligTuru;
  ivedi: boolean;
  tutuklu: boolean;
  n: number | null;
  birim: Birim | null;
  /** The calendar choice cell (AYRINTI `takvimKimligi`), see cekirdek/takvimHucresi. */
  takvim?: string;
  /** The AYRINTI cell as it stands, so one key can be changed without losing the others. */
  ayrintiHam?: string;
}

export interface TebligatSatiri {
  kayitNo: string;
  dosya: string;
  tebligTarihi: string;
  konu: string;
  kanal: string;
  belge: string;
  sureKayit: string;
  durum: string;
}

export interface SureDeposu {
  cihaz: string;
  yer: Yerler;
  dosyalar: DosyaSatiri[];
  /** Live süreler only: a row whose number is in SİLİNENLER is not in this list. */
  sureler: SureSatiri[];
  /** The retired rows, kept for one question only: is a SÜRELİ İŞ sentence one the program wrote? */
  geriAlinan?: SureSatiri[];
  tebligatlar: TebligatSatiri[];
  ekip: { ad: string; rol: string }[];
  ayarlar: { anahtar: string; deger: string }[];
  /** Other numbers in the E and T series (hearings, collections, retired rows, the waiting list). */
  numaralar: string[];
  tavanE: number;
  tavanT: number;
  buro: string;
  takvimId: string;
}
