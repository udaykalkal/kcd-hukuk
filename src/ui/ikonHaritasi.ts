import type { IkonAd } from "./app/Ikon";
import type { Yer } from "./app/rota";
import type { TintAilesi } from "./ds/tint";

/**
 * The one table that says which icon stands for which thing, so a screen never picks its own. Pure: no React, no sheet.
 * A kind of record (a dosya, a duruşma, a tahsilat) and an action (düzenle, arşivle) each have one icon; the places of the
 * program (rail, ⌘K, phone bar) have theirs. The program never deletes a file, so there is no "sil" icon: a record moves
 * out of sight with `arsivle`.
 */

/** What a row or a tile is: the leading mark of a record. */
export type KayitTuru =
  | "dava" | "icra" | "ceza" | "arabuluculuk" | "sorusturma"
  | "muvekkil" | "muvekkilKisi" | "muvekkilSirket"
  | "durusma" | "sure" | "gorev" | "toplanti" | "tebligat" | "not" | "takvim"
  | "belge" | "dilekce" | "sablon" | "klasor" | "drive" | "mahkeme"
  | "tahsilat" | "masraf" | "anlasma" | "taksit" | "makbuz";

export const KAYIT_IKONU: Record<KayitTuru, IkonAd> = {
  dava: "scale",
  icra: "icra",
  ceza: "ceza",
  arabuluculuk: "arabuluculuk",
  sorusturma: "sorusturma",
  muvekkil: "user",
  muvekkilKisi: "user",
  muvekkilSirket: "building",
  durusma: "durusma",
  sure: "hourglass",
  gorev: "gorev",
  toplanti: "users",
  tebligat: "tebligat",
  not: "note",
  takvim: "calendar",
  belge: "file",
  dilekce: "dilekce",
  sablon: "sablon",
  klasor: "folder",
  drive: "drive",
  mahkeme: "mahkeme",
  tahsilat: "tahsilat",
  masraf: "masraf",
  anlasma: "anlasma",
  taksit: "taksit",
  makbuz: "receipt",
};

/** What a person can do to a record or a list: one icon per verb. */
export type Eylem =
  | "yeni" | "ac" | "duzenle" | "kopyala" | "bagla" | "ayir" | "birlestir" | "arsivle"
  | "ara" | "filtre" | "sirala" | "genislet" | "daralt" | "ayarlar" | "kisiEkle"
  | "indir" | "yukle" | "disaAktar" | "yazdir" | "yenile" | "kilitle"
  | "tamamla" | "tarihDegistir" | "uyari" | "bilgi" | "asistan";

export const EYLEM_IKONU: Record<Eylem, IkonAd> = {
  yeni: "plus",
  ac: "disaAktar",
  duzenle: "duzenle",
  kopyala: "kopyala",
  bagla: "bagla",
  ayir: "ayir",
  birlestir: "birlestir",
  arsivle: "arsiv",
  ara: "search",
  filtre: "filtre",
  sirala: "sirala",
  genislet: "genislet",
  daralt: "daralt",
  ayarlar: "ayarlar",
  kisiEkle: "kisiEkle",
  indir: "indir",
  yukle: "yukle",
  disaAktar: "disaAktar",
  yazdir: "yazdir",
  yenile: "yenile",
  kilitle: "lock",
  tamamla: "onay",
  tarihDegistir: "calendar",
  uyari: "uyari",
  bilgi: "bilgi",
  asistan: "spark",
};

/** The places of the program: rail, ⌘K, phone bar. */
export const YER_IKONU: Record<Yer, IkonAd> = {
  bugun: "sun",
  dosyalar: "folder",
  takvim: "calendar",
  belgeler: "file",
  mali: "coins",
  hukuk: "hukuk",
  muvekkiller: "users",
  asistan: "spark",
  ayarlar: "ayarlar",
};

const kucuk = (s: string): string => s.toLocaleLowerCase("tr");

/** The kind of a dosya from its Dosyalar tab or its kind word ("Davalar", "İcra", "Soruşturma", "Arabuluculuk"). */
export function dosyaIkonu(tur: string): IkonAd {
  const t = kucuk(tur);
  if (t.startsWith("icra") || t.startsWith("i̇cra")) return KAYIT_IKONU.icra;
  if (t.startsWith("soruş")) return KAYIT_IKONU.sorusturma;
  if (t.startsWith("arabulucu")) return KAYIT_IKONU.arabuluculuk;
  if (t.startsWith("ceza")) return KAYIT_IKONU.ceza;
  return KAYIT_IKONU.dava;
}

const SIRKET = [" a.ş", " aş", " ltd", " şti", "şirket", "anonim", "limited", "holding", " san.", " tic.", "vakf", "dernek", "belediye", "kooperatif", "tüzel"];

/** A client is a person or a company: a company word in the name, or in the kind word, decides. */
export function muvekkilIkonu(ad: string, tur = ""): IkonAd {
  const s = ` ${kucuk(tur)} ${kucuk(ad)} `;
  return SIRKET.some((k) => s.includes(k)) ? KAYIT_IKONU.muvekkilSirket : KAYIT_IKONU.muvekkilKisi;
}

/** The icon of a document by its kind word ("dilekçe", "ihtarname", "sözleşme", "makbuz"); anything else is a plain document. */
export function belgeIkonu(tur: string): IkonAd {
  const t = kucuk(tur);
  if (/dilek|cevap|itiraz|istinaf|temyiz|layiha/.test(t)) return KAYIT_IKONU.dilekce;
  if (/sözleşme|protokol|anlaşma|vekalet|vekâlet/.test(t)) return KAYIT_IKONU.anlasma;
  if (/ihtar|tebli/.test(t)) return KAYIT_IKONU.tebligat;
  if (/makbuz|fatura/.test(t)) return KAYIT_IKONU.makbuz;
  if (/şablon|sablon/.test(t)) return KAYIT_IKONU.sablon;
  return KAYIT_IKONU.belge;
}

/** The tile of a dosya by its kind (Dava blue, İcra orange, Soruşturma teal, Arabuluculuk purple): one map for headers, pickers and lists. */
export const DOSYA_KUTU: Record<"dava" | "icra" | "sorusturma" | "arabuluculuk", { ikon: IkonAd; ton: TintAilesi }> = {
  dava: { ikon: "mahkeme", ton: "blue" },
  icra: { ikon: "icra", ton: "orange" },
  sorusturma: { ikon: "sorusturma", ton: "teal" },
  arabuluculuk: { ikon: "arabuluculuk", ton: "purple" },
};
