/** Record numbers: the office's number is the id; the two-letter device tag is dropped (docs/VERITABANI.md §8.2b, §4). */

const BICIM = /^([A-Za-z]{1,2})[-\s]?(\d{1,8})(?:-([A-Za-z][A-Za-z0-9]{1,3}))?$/;
/** A özet's number is the dosya's: `OZ-D-0118`. */
const OZET_BICIM = /^(OZ)-([A-Za-z])-(\d{1,8})(?:-([A-Za-z][A-Za-z0-9]{1,3}))?$/i;

export interface KimlikBilgisi {
  /** The series: the letters before the number (`D`, `E`, `EM`, `OZ` …). */
  seri: string;
  sayi: number;
  /** The number without a device tag: `D-0347`. */
  kanonik: string;
  /** The device tag in lower case, or null. */
  etiket: string | null;
}

const doldur = (s: string): string => s.padStart(4, "0");

/** The parts of a record number, or null when it is not of the office's shape. */
export function kimlikCoz(ham: string): KimlikBilgisi | null {
  const s = ham.normalize("NFC").trim();
  const oz = OZET_BICIM.exec(s);
  if (oz) {
    const sayi = Number(oz[3]);
    return { seri: "OZ", sayi, kanonik: `OZ-${(oz[2] ?? "").toUpperCase()}-${doldur(oz[3] ?? "")}`, etiket: oz[4] ? oz[4].toLowerCase() : null };
  }
  const m = BICIM.exec(s);
  if (!m) return null;
  const onek = (m[1] ?? "").toUpperCase();
  return { seri: onek, sayi: Number(m[2]), kanonik: `${onek}-${doldur(m[2] ?? "")}`, etiket: m[3] ? m[3].toLowerCase() : null };
}

/** A number of another shape (the old program's `E-D-0321-2026-11-19-1255`) kept as written; a character a document id cannot hold becomes "-". */
export function guvenliKimlik(ham: string): string {
  return ham.normalize("NFC").trim().replace(/[^A-Za-z0-9_.-]/g, "-").replace(/^\.+$/, (m) => "-".repeat(m.length));
}

/** The number with its device tag kept (for the one case where dropping it would make two ids equal). */
export const etiketliKimlik = (k: KimlikBilgisi): string => (k.etiket ? `${k.kanonik}-${k.etiket}` : k.kanonik);

/** The id a link's text points to: the canonical number when it is of the office's shape, otherwise the text trimmed. */
export function baglantiKimligi(ham: string): string {
  return kimlikCoz(ham)?.kanonik ?? ham.normalize("NFC").trim();
}

/** The series each collection's numbers belong to; a series can be shared by two collections. */
export const SERI_KOLEKSIYONLARI: Readonly<Record<string, readonly string[]>> = {
  D: ["dosyalar"],
  M: ["muvekkiller"],
  E: ["durusmalar", "sureler"],
  T: ["tebligatlar", "tahsilatlar"],
  G: ["gorevler"],
  N: ["notlar"],
  H: ["etkinlikler"],
  A: ["anlasmalar"],
  X: ["masraflar"],
  EM: ["emsaller"],
  BK: ["belgeKayitlari"],
  YZ: ["yazismalar"],
  HT: ["hatalar"],
  OZ: ["ozetler"],
};

/** The collections a link prefix may point to. */
export function hedefKoleksiyonlari(id: string): string[] {
  const k = kimlikCoz(id);
  return k ? [...(SERI_KOLEKSIYONLARI[k.seri] ?? [])] : [];
}
