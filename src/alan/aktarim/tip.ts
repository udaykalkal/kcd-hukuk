import type { OkunanKayit, Sorun } from "../../veri/oku";

/** One plain record of the database: `id` and its typed fields. An empty field is absent, never "" or null. */
export type Kayit = { id: string } & Record<string, unknown>;

/** Where a record came from, so it can be traced back to its cell. */
export interface Kaynak {
  dosya: string;
  sekme: string;
  satir: number;
}

/** One tab of one workbook as the session read it. `tur` is the tab kind word of `sema/tur`. */
export interface KaynakTablo {
  /** The workbook's role (`dosya`, `muvekkil`, `masraf:<year>` …). */
  dosya: string;
  /** The tab's title. */
  sekme: string;
  tur: string;
  kayitlar: readonly OkunanKayit[];
  /** Rows with no number at all: imported under a number made from their place. */
  numarasizlar?: readonly OkunanKayit[];
  /** Why the tab (or the whole workbook, `tur` of the workbook) could not be read: its records are empty then. */
  okunamadi?: string;
  /** The reader's findings of the tab; the rows without a number are told by these. */
  sorunlar: readonly Sorun[];
}

export interface AktarimEkip {
  kisa: string;
  ad?: string;
  gelir?: string;
  rol?: string;
  buro?: string;
  eposta?: string;
  aktif: boolean;
}

export interface AktarimBuro {
  kod: string;
  ad: string;
  renk: string;
  ana: boolean;
}

/** What the connection file holds that the database takes over. */
export interface AktarimBaglanti {
  burolar: readonly AktarimBuro[];
  /** AYARLAR as the session parsed it: key → value. */
  ayarlar: Readonly<Record<string, unknown>>;
  /** NUMARALAR: series letter → hand-kept floor. */
  numaralar: Readonly<Record<string, number>>;
  klasorler?: readonly { rol: string; buro: string; id: string; ad: string; yazma: boolean }[];
  takvimler?: Readonly<Record<string, { durusma?: string; gorev?: string }>>;
  eposta?: Readonly<Record<string, string>>;
}

export interface AktarimGirdisi {
  tablolar: readonly KaynakTablo[];
  baglanti: AktarimBaglanti;
  /** "YYYY-MM-DD": what is work and what is history is decided against this day. */
  devirGunu: string;
  ekip: readonly AktarimEkip[];
}

export interface Degisiklik {
  id: string;
  alan: string;
  eski: string;
  yeni: string;
  kural: string;
}

export interface Soru {
  id: string;
  /** The kind of question, in words: the report groups by it ("İki kişi olabilecek ad"). */
  tur: string;
  alan: string;
  deger: string;
  soru: string;
  /** For a name that may be several people: the separate names the rules propose. */
  oneri?: string[];
}

export interface KoleksiyonRaporu {
  sayi: number;
  degisiklikler: Degisiklik[];
  sorular: Soru[];
}

export interface Yinelenen {
  koleksiyon: string;
  id: string;
  /** Every row that carries the number; the first one was imported. */
  kaynaklar: Kaynak[];
  /** True when the rows hold the same values. */
  ayniIcerik: boolean;
}

export interface KimlikCakismasi {
  koleksiyon: string;
  /** The id both would have had without the device tag. */
  id: string;
  /** The ids they were imported under (tags kept). */
  yeniler: string[];
}

export interface KopukBaglanti {
  koleksiyon: string;
  id: string;
  alan: string;
  hedef: string;
  hedefKoleksiyonlar: string[];
  /** The target is a number the removal log has retired. */
  silinmis: boolean;
}

export interface AtlananSatir {
  koleksiyon: string;
  kaynak: Kaynak;
  neden: string;
}

export interface OkunmayanSekme {
  dosya: string;
  sekme: string;
  neden: string;
}

export interface BosKoleksiyon {
  koleksiyon: string;
  /** Why nothing came: no such tab in what the session reads, a tab with no rows, a tab that could not be read, or all rows skipped. */
  neden: string;
}

/** A müvekkil tied to a typed name by a weaker match, for a person to confirm. */
export interface KismiEslesme {
  /** The name as typed (after the naming rule). */
  ad: string;
  muvekkil: string;
  muvekkilAdi: string;
  /** Rows tied this way. */
  sayi: number;
}

/** Two müvekkil records that may be one client: offered to a person, never merged. */
export interface OlasiCift {
  muvekkiller: [string, string];
  adlar: [string, string];
  /** The Gelir (or dosya, masraf) labels that pointed at both, with the rows each has. */
  etiketler: { ad: string; sayi: number }[];
  /** Why they are offered: a label fitted both, their cleaned names are equal or one begins with the other, or both. */
  sebep: "etiket" | "ad" | "ikisi";
}

/** One check the first load must pass (docs/VERITABANI.md §8.2d). */
export interface Denetim {
  ad: string;
  gecti: boolean;
  /** `engel`: a real inconsistency, closes the write. `bilgi`: shown and counted (a neutral "i"), closes nothing. */
  tur: "engel" | "bilgi";
  beklenen: number;
  bulunan: number;
  /** What differs, when the check failed. */
  ayrinti?: string;
}

/** The program's suggestion for a name it did not tie: never applied, a person accepts it or not. */
export interface Oneri {
  muvekkil: string;
  neden: "kismi" | "taraf" | "ciftGrup";
  aciklama: string;
}

/** The rows that carry one typed name and are not tied to a müvekkil. */
export interface EslesmemisGrup {
  etiket: string;
  satir: number;
  /** Money by currency in kuruş (tahsilat net, masraf gider, anlaşma and taksit tutar). */
  toplam: Record<string, number>;
  /** Money received in a masraf ledger (avans), by currency. */
  avans?: Record<string, number>;
  yillar: string[];
  oneri?: Oneri;
  /** The first five numbers. */
  ornekler: string[];
  /** The first three "Tabloda yazan" remarks of the group: what the sheet says about these rows. */
  notlar: string[];
}

export interface EslesmemisTur {
  satir: number;
  toplam: Record<string, number>;
  /** Biggest total first. */
  gruplar: EslesmemisGrup[];
}

export interface Baglanamayan {
  koleksiyon: string;
  id: string;
  neden: string;
  /** `dosyasiz`: no dosya and nothing in the text names one (information); `dosyaMuvekkilsiz`: its dosya has no müvekkil (information); `kirik`: its dosya number points to no dosya (a broken link). */
  sebep: "dosyasiz" | "dosyaMuvekkilsiz" | "kirik";
  /** "Tabloda yazan": the row's own words. */
  not?: string;
}

/** A money row whose date cell could only be read by the naming rule ("22/072025"): it changed year in the report, so it is listed. */
export interface TarihOnarilan {
  koleksiyon: string;
  id: string;
  eski: string;
  yeni: string;
  tutar: Record<string, number>;
}

export interface DosyaKazandi {
  koleksiyon: string;
  id: string;
  etiket: string;
  /** The müvekkil the label led to (empty when it fitted none), and the one the row's dosya gave. */
  eski: string;
  yeni: string;
}

export interface Rapor {
  /** Records per collection. */
  sayilar: Record<string, number>;
  koleksiyonlar: Record<string, KoleksiyonRaporu>;
  yinelenenler: Yinelenen[];
  kimlikCakismalari: KimlikCakismasi[];
  kopukBaglantilar: KopukBaglanti[];
  atlananlar: AtlananSatir[];
  /** Storage-form conversions that are not corrections (a Drive link to its id, a date to ISO, an amount to kuruş), counted by rule and not listed. */
  bicimCevirileri: Record<string, number>;
  /** Values typed from their usual text form (dates, hours, money, yes/no), counted by kind; only unusual spellings are lines. */
  donusumler: Record<string, number>;
  /** Fields filled with the sheet's documented default for an empty cell, counted by `koleksiyon.alan`. */
  varsayilanlar: Record<string, number>;
  okunmayanSekmeler: OkunmayanSekme[];
  /** Names tied to a müvekkil by a whole-word part of its name: marked `muvekkilEslesme: "kismi"` on the record. */
  kismiEslesmeler: KismiEslesme[];
  /** Rows tied to a müvekkil, by how: `numara`, `ad`, `dosya`; and the rows left `yok` (eşleşmemiş). */
  eslesmeYontemleri: Record<string, number>;
  /** Money rows (and dosyalar) that stayed "Eşleşmemiş", per kind, grouped by the typed name. A person ties them in the program. */
  eslesmemis: Record<string, EslesmemisTur>;
  /** Money rows the program tied by itself because the typed name fits exactly one client (`muvekkilEslesme: "otomatik"`, with `eslesme` on the record), per kind with the total: counted apart from the rows tied by number. */
  otomatikBaglanan: Record<string, { satir: number; toplam: Record<string, number> }>;
  /** Rows that hang on a dosya whose müvekkil is not tied: reachable through the dosya, not lost. */
  eslesmemisDosyayaBagli: Record<string, number>;
  /** The only rows allowed to remain without a müvekkil, with the reason. The aim is none. */
  baglanamayanlar: Baglanamayan[];
  /** Rows whose own dosya decided over what their label said. */
  dosyaKazandilar: DosyaKazandi[];
  denetimler: Denetim[];
  /** Money rows whose typed date was repaired, with their total per currency. */
  tarihiOnarilan: { satirlar: TarihOnarilan[]; toplam: Record<string, number> };
  /** Tahsilat rows whose time is known only from the AY column (no TARİH), with their total per currency. */
  sadeceAy: { satir: number; toplam: Record<string, number> };
  /** Tahsilat rows whose TARİH and AY name different months: both kept, `donem` from TARİH. */
  tarihAyUyusmuyor: { id: string; tarih: string; ay: string }[];
  /** Per kind: records tied to a müvekkil, and all records. */
  baglanti: Record<string, { bagli: number; toplam: number; eslesmemis?: number }>;
  /** Pairs of müvekkil records that may be one client. */
  olasiCiftMuvekkiller: OlasiCift[];
  /** Who or what wrote lines but is not on the team (a script, a former user, the owner): each distinct text with its count. Not questions. */
  ekipDisiYazanlar: { deger: string; sayi: number }[];
  /** How the related-file descriptions of dosyalar were tied. */
  bagliOzeti: { numara: number; mahkemeEsas: number; esas: number; metin: number };
  /** A collection of the sheets that came out empty, and why: an empty collection is never silent. */
  bosKoleksiyonlar: BosKoleksiyon[];
  toplam: { degisiklik: number; soru: number; kopukBaglanti: number; yinelenen: number; atlanan: number; kimlikCakismasi: number; olasiCift: number; baglanamayan: number };
}

export interface KisaListeSatiri {
  id: string;
  gun: string;
  ozet: string;
  dosya?: string;
  sorumlu?: string;
}

/** The §8.1 safeguard: live obligations that the cut-off would otherwise archive unseen. */
export interface KisaListeler {
  sureler: KisaListeSatiri[];
  gorevler: KisaListeSatiri[];
  durusmalar: KisaListeSatiri[];
}

export interface AktarimSonucu {
  koleksiyonlar: Record<string, Kayit[]>;
  rapor: Rapor;
  kisaListeler: KisaListeler;
}
