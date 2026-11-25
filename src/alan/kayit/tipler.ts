import type { Deger, KayitNo } from "../../cekirdek/kayit";
import type { Adim as OrtakAdim, Hucre, Plan as OrtakPlan, SekmeRef as OrtakSekme } from "../../veri/plan";

export type { Hucre };

/** Codes named in docs/spec/kayitlar.md §7 for this slice. Text lives in cekirdek when that file is extended. */
export type KayitKodu =
  | "zorunlu_alan"
  | "kayit_yok"
  | "gecersiz_tarih"
  | "gecersiz_saat"
  | "gecersiz_secim"
  | "alan_salt_okunur"
  | "degisiklik_yok"
  | "tc_kimlik_yasak"
  | "toplanti_komutu"
  | "zaten_tamam"
  | "tek_baglanti";

export interface SekmeRef extends OrtakSekme {
  ad: string;
}

export type Adim =
  | Extract<OrtakAdim, { tur: "yaz" }>
  | { tur: "ekle"; sekme: SekmeRef; kayitNo: KayitNo; degerler: Record<string, Deger>; gunluk?: boolean }
  | (Extract<OrtakAdim, { tur: "sil" }> & { neden: string });

/** The one Plan, plus the fields this slice reads on an activity line. */
export interface Plan extends Omit<OrtakPlan, "adimlar"> {
  adimlar: Adim[];
  /** Command a `geriAl` plan undoes. */
  geriKomut?: string;
  /** Main kayıt no when it is not the first step (a person, for a PIN line). */
  kayit?: string;
  /** Set when the lawyer confirmed a duplicate. The activity line names it. */
  onay?: "mukerrer";
}

export type PlanSonuc =
  | { durum: "plan"; plan: Plan }
  | { durum: "reddedildi"; kod: KayitKodu; alanlar?: string[]; p?: Record<string, string> };

export interface EkipUyesi {
  kisa: string;
  /** The full name, when the team list has it. */
  ad?: string;
  aktif: boolean;
}

export type DosyaTuru = "dava" | "icra" | "sorusturma" | "arabuluculuk";

export interface DosyaKaydi {
  kayitNo: KayitNo;
  tur: DosyaTuru;
  muvekkilNo: KayitNo;
  durum: string;
  mahkeme?: string;
  esas?: string;
  baslik?: string;
  toplantiTarihleri?: string | null;
}

export interface MuvekkilKaydi {
  kayitNo: KayitNo;
  ad: string;
}

export interface GorevKaydi {
  kayitNo: KayitNo;
  is: string;
  durum: string;
  son?: string | null;
  saat?: string | null;
  dosyaNo?: string | null;
  dosyaEtiket?: string | null;
  muvekkilNo?: string | null;
  sorumlu: string;
  atayan?: string | null;
  olusturma?: string | null;
  tamamlanma?: string | null;
  kaynak?: string | null;
  not?: string | null;
  bitis?: string | null;
  tur?: string | null;
  belge?: string | null;
  /** The calendar choice cell (AYRINTI `takvimKimligi`), see cekirdek/takvimHucresi. */
  takvimKimligi?: string | null;
  /** The AYRINTI cell as it stands. */
  ayrintiHam?: string | null;
}

export interface NotKaydi {
  kayitNo: KayitNo;
  tarih: string;
  kim: string;
  kayit: KayitNo;
  kayitAdi: string;
  metin: string;
  tur: string;
}

export interface EtkinlikKaydi {
  kayitNo: KayitNo;
  zaman: string;
  kim: string;
  cihaz: string;
  kayit: string;
  olay: string;
}

export interface YazismaKaydi {
  kayitNo: KayitNo;
  tarih: string;
  muvekkilNo: KayitNo;
  dosyaNo?: string | null;
  kanal: string;
  konu: string;
  kim: string;
  yon: string;
}

export interface SekmeIdleri {
  gorev: number;
  not: number;
  etkinlik: number;
  arabuluculuk: number;
}

/**
 * Rows already read. `emekli` is the SİLİNENLER kayıt nos (never issued again).
 * `ayrilmis` is numbers already taken on this page. `tavan` is the NUMARALAR floor.
 * `paraAlanlar` / `belgeAlanlar` name cells the activity line must not quote.
 */
export interface KayitDeposu {
  kim: string;
  cihaz: string;
  ekip: readonly EkipUyesi[];
  dosyalar: readonly DosyaKaydi[];
  muvekkiller: readonly MuvekkilKaydi[];
  gorevler: readonly GorevKaydi[];
  notlar: readonly NotKaydi[];
  etkinlik: readonly EtkinlikKaydi[];
  yazismalar?: readonly YazismaKaydi[];
  emekli?: readonly string[];
  ayrilmis?: readonly string[];
  tavan?: Readonly<Record<string, number>>;
  paraAlanlar?: readonly string[];
  belgeAlanlar?: readonly string[];
  uygulamaId: string;
  dosyaId: string;
  sekmeId: SekmeIdleri;
  /** Kayıt-no heading of this office, for example the test world's "KCD NO". */
  noBaslik: string;
}
