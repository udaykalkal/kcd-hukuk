import { hataMetni } from "../cekirdek/hata";
import type { DosyaIcerik, Magaza, TabloIcerik } from "../oturum/baglan";
import type { AlanBaslik } from "../sema/baslik";
import { TUR, turTanimiAl } from "../sema/tur";
import type { OkunanKayit } from "../veri/oku";

/**
 * "Verileri dışa aktar" (Ayarlar › Veri ve bakım): every table the signed-in person's session holds, written into one Excel file
 * in the browser. Nothing here writes to a sheet, to Drive or to the database: it only reads the session's store (which
 * is the same store whether the office works on the Sheets or on the database), so it works in both modes.
 */

export type GrupNo = "muvekkil" | "dosya" | "durusma" | "gorev" | "mali" | "belge" | "kisi" | "ictihat" | "ayar" | "silinen" | "diger";

export interface Grup {
  no: GrupNo;
  ad: string;
}

/** The groups as a lawyer names them, in the order of the tick list. */
export const GRUPLAR: readonly Grup[] = [
  { no: "muvekkil", ad: "Müvekkiller" },
  { no: "dosya", ad: "Dosyalar (davalar, icra, soruşturma, arabuluculuk)" },
  { no: "durusma", ad: "Duruşmalar ve takvim" },
  { no: "gorev", ad: "Görevler" },
  { no: "mali", ad: "Mali (gelir, gider, tahsilat, ödemeler)" },
  { no: "belge", ad: "Belge kayıtları ve tebligatlar" },
  { no: "kisi", ad: "Kişiler, ekip ve yetkiler" },
  { no: "ictihat", ad: "Eklenen içtihat kararları" },
  { no: "ayar", ad: "Ayarlar, Resmî tablolar ve ofis onayları" },
  { no: "silinen", ad: "Silinenler" },
  { no: "diger", ad: "Diğer" },
];

/** Tab kind → group. A kind not listed (and a grid with no schema) goes to "Diğer", or to Mali when it sits in a Gelir or Masraf file. */
const TUR_GRUBU: Readonly<Record<string, GrupNo>> = {
  [TUR.muvekkil]: "muvekkil",
  [TUR.dava]: "dosya",
  [TUR.icra]: "dosya",
  [TUR.sorusturma]: "dosya",
  [TUR.arabuluculuk]: "dosya",
  [TUR.durusma]: "durusma",
  [TUR.biten]: "durusma",
  [TUR.sure]: "durusma",
  [TUR.gorev]: "gorev",
  [TUR.not]: "gorev",
  [TUR.tahsilat]: "mali",
  [TUR.anlasma]: "mali",
  [TUR.taksit]: "mali",
  [TUR.masraf]: "mali",
  AY_TABLOSU: "mali",
  [TUR.belge]: "belge",
  [TUR.tebligat]: "belge",
  [TUR.yazisma]: "belge",
  [TUR.ozet]: "belge",
  [TUR.ekip]: "kisi",
  [TUR.emsal]: "ictihat",
  [TUR.ayar]: "ayar",
  [TUR.silinen]: "silinen",
  [TUR.etkinlik]: "diger",
  [TUR.hata]: "diger",
};

/** The group of a tab kind; a kind with no group sits in Mali when its file is a Gelir or Masraf file, else in Diğer. */
export function turGrubu(tur: string, rol: string): GrupNo {
  return TUR_GRUBU[tur] ?? (rol === "gelir" || rol.startsWith("masraf:") ? "mali" : "diger");
}

/** The Turkish name of a table by its kind. */
const TUR_ADI: Readonly<Record<string, string>> = {
  [TUR.muvekkil]: "Müvekkiller",
  [TUR.dava]: "Davalar",
  [TUR.icra]: "İcra takipleri",
  [TUR.sorusturma]: "Soruşturmalar",
  [TUR.arabuluculuk]: "Arabuluculuk",
  [TUR.durusma]: "Duruşmalar",
  [TUR.biten]: "Biten duruşmalar",
  [TUR.sure]: "Süreler",
  [TUR.gorev]: "Görevler",
  [TUR.not]: "Notlar",
  [TUR.tahsilat]: "Tahsilatlar",
  [TUR.anlasma]: "Anlaşmalar",
  [TUR.taksit]: "Taksitler",
  [TUR.masraf]: "Masraf defteri",
  [TUR.belge]: "Belge kayıtları",
  [TUR.tebligat]: "Tebligatlar",
  [TUR.yazisma]: "Yazışmalar",
  [TUR.ozet]: "Dosya özetleri",
  [TUR.ekip]: "Ekip",
  [TUR.emsal]: "Eklenen içtihatlar",
  [TUR.ayar]: "Ayarlar",
  [TUR.silinen]: "Silinenler",
  [TUR.etkinlik]: "Etkinlik kaydı",
  [TUR.hata]: "Hata kayıtları",
};

/** What the file a table lives in is called (used to tell apart tables of the same name, such as each file's Silinenler). */
function rolAdi(rol: string): string {
  if (rol.startsWith("masraf:")) return `masraf ${rol.slice(7)}`;
  const ad: Record<string, string> = { dosya: "dosya listesi", muvekkil: "müvekkil listesi", durusma: "duruşma listesi", gelir: "gelir", uygulama: "uygulama kayıtları", baglanti: "ayarlar dosyası" };
  return ad[rol] ?? rol;
}

/** One table of the office as the tick list shows it. */
export interface TabloBilgi {
  /** Stable key of the table in this session (file + tab). */
  anahtar: string;
  rol: string;
  ad: string;
  grup: GrupNo;
  /** The tab kind word (`DAVALAR`, …), or `ham` for a grid with no schema. */
  tur: string;
  /** Rows (records, and rows that have no number yet). 0 for a table that could not be read. */
  satir: number;
  /** Why it could not be read, in plain words; null when it was. */
  okunamadi: string | null;
  /** The field whose date the date range applies to; null when the table has no record date. */
  tarihAlani: string | null;
  kaynak: TabloIcerik;
  alanlar: readonly AlanBaslik[] | null;
}

export function kayitlar(t: TabloIcerik): OkunanKayit[] {
  return t.okuma ? [...t.okuma.kayitlar, ...(t.okuma.numarasizKayitlar ?? [])] : [];
}

/** The field a date range is applied to: the first plain date field of the schema (the record's own date). */
function tarihAlaniBul(alanlar: readonly AlanBaslik[] | null): string | null {
  return alanlar?.find((a) => a.tur === "tarih" || a.tur === "tarihSaat")?.alan ?? null;
}

/** Every table the session holds, grouped, with its row count. Reading this is cheap: it only counts what is already in memory. */
export function tabloListesi(m: Magaza | null): TabloBilgi[] {
  if (!m) return [];
  const dosyalar: DosyaIcerik[] = [...Object.values(m.dosyalar), ...(m.baglantiDosyasi ? [m.baglantiDosyasi] : [])];
  const liste: TabloBilgi[] = [];
  for (const d of dosyalar) {
    for (const t of d.tablolar) {
      const tanim = turTanimiAl(d.rol, t.sekme.tur);
      const alanlar = tanim?.alanlar ?? null;
      const grup = turGrubu(t.sekme.tur, d.rol);
      const ad = TUR_ADI[t.sekme.tur] ?? (t.sekme.tur === "AY_TABLOSU" ? `Gelir ${t.sekme.ad}` : t.sekme.ad || t.baslik || "Tablo");
      const okunamadi = d.hata ? hataMetni(d.hata) : t.hata ? hataMetni(t.hata, { sekme: t.sekme.ad }) : alanlar && !t.okuma ? "Tablo okunamadı." : !alanlar && !t.ham ? "Tablo okunamadı." : null;
      const satir = okunamadi ? 0 : alanlar ? kayitlar(t).length : t.ham?.length ?? 0;
      liste.push({ anahtar: `${d.rol}#${t.sekme.sheetId}`, rol: d.rol, ad, grup, tur: alanlar ? t.sekme.tur : "ham", satir, okunamadi, tarihAlani: tarihAlaniBul(alanlar), kaynak: t, alanlar });
    }
  }
  // two tables of one name (each file has its own Silinenler) are told apart by the file they live in; tabs of one kind in
  // one file (a Biten tab for each year) by the title of the tab
  const say = (l: readonly TabloBilgi[]) => {
    const c = new Map<string, number>();
    for (const t of l) c.set(t.ad, (c.get(t.ad) ?? 0) + 1);
    return c;
  };
  const sayac = say(liste);
  const dosyali = liste.map((t) => ((sayac.get(t.ad) ?? 0) > 1 ? { ...t, ad: `${t.ad} (${rolAdi(t.rol)})` } : t));
  const sayac2 = say(dosyali);
  const adli = dosyali.map((t) => ((sayac2.get(t.ad) ?? 0) > 1 ? { ...t, ad: `${TUR_ADI[t.kaynak.sekme.tur] ?? t.ad} – ${t.kaynak.sekme.ad}` } : t));
  const sira = new Map(GRUPLAR.map((g, i) => [g.no, i]));
  return adli.map((t, i) => ({ t, i })).sort((a, b) => (sira.get(a.t.grup) ?? 99) - (sira.get(b.t.grup) ?? 99) || a.i - b.i).map((x) => x.t);
}

/** The "temiz başlangıç" day the office set, if the program has one yet (read defensively: the setting may not exist). */
export function temizBaslangicOku(m: Magaza | null): string | null {
  const v: unknown = m?.baglanti?.ayarlar?.["temizBaslangic"];
  const ham = typeof v === "string" ? v : v && typeof v === "object" ? ((v as Record<string, unknown>)["tarih"] ?? (v as Record<string, unknown>)["gun"]) : null;
  return typeof ham === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ham.trim()) ? ham.trim() : null;
}

export interface Secim {
  /** The `anahtar` of every ticked table. */
  tablolar: ReadonlySet<string>;
  /** ISO days, both ends included; empty = no end. */
  baslangic: string;
  bitis: string;
  /** Rows older than the office's clean start are written too. */
  eskiDahil: boolean;
  /** The id columns (kayıt no and links) are written; the readable names beside them are written either way. */
  kimlik: boolean;
}

export const BOS_SECIM: Secim = { tablolar: new Set(), baslangic: "", bitis: "", eskiDahil: true, kimlik: true };

/** Ticking a whole group, or unticking it. */
export function grubuIsaretle(secili: ReadonlySet<string>, liste: readonly TabloBilgi[], grup: GrupNo, isaret: boolean): Set<string> {
  const yeni = new Set(secili);
  for (const t of liste) if (t.grup === grup) (isaret ? yeni.add(t.anahtar) : yeni.delete(t.anahtar));
  return yeni;
}

/** `tam`: every table of the group is ticked; `kismen`: some are. */
export function grupDurumu(secili: ReadonlySet<string>, liste: readonly TabloBilgi[], grup: GrupNo): "tam" | "kismen" | "yok" {
  const g = liste.filter((t) => t.grup === grup);
  const n = g.filter((t) => secili.has(t.anahtar)).length;
  return n === 0 ? "yok" : n === g.length ? "tam" : "kismen";
}

export const secilenToplam = (liste: readonly TabloBilgi[], secili: ReadonlySet<string>): { tablo: number; satir: number } => {
  const s = liste.filter((t) => secili.has(t.anahtar));
  return { tablo: s.length, satir: s.reduce((a, t) => a + t.satir, 0) };
};

/** A file this big warns before it starts. */
export const BUYUK_DOSYA_SATIRI = 500_000;

const ISO_GUN = /^\d{4}-\d{2}-\d{2}/;

/** Whether a row stays after the date range and the clean start. A row with no readable record date always stays. */
export function satirKalir(gun: string | null, secim: Pick<Secim, "baslangic" | "bitis" | "eskiDahil">, temiz: string | null): boolean {
  if (gun === null || !ISO_GUN.test(gun)) return true;
  const g = gun.slice(0, 10);
  if (secim.baslangic && g < secim.baslangic) return false;
  if (secim.bitis && g > secim.bitis) return false;
  if (!secim.eskiDahil && temiz && g < temiz) return false;
  return true;
}

