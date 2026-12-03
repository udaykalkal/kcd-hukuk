import { RESMI_TABLOLAR } from "../../../alan/hukuk/sorgular";
import { hesapNotunuCoz } from "../../../servis/hesapSonuc";

/** A calculation read back from the note it was saved as. */
export interface KayitliHesap {
  /** The calculator's id (opens with `#hukuk?s=hesap&modul=<id>`). */
  id: string;
  /** The inputs as they were typed, by field name; only the fields the note names. */
  girdi: Record<string, string>;
  /** The saved result line ("Sonuç: …"), kept to stand beside the new one. */
  eskiSonuc: string;
  /** The rows of the module forms' lists, as the note saved them (a note written before 2.22 has none). */
  listeler?: Record<string, string[][]>;
  /** What the note could not keep (an old note of a calculator with lists): shown, never replayed as a clean calculation. */
  eksik?: string;
}

/**
 * A saved calculation read back from its note (all 74 calculators, the one format of `hesapNotu`): the calculator and the
 * typed fields. Another kind of note gives null; nothing is guessed. Switches written "evet" start as yes.
 */
export function kayitliHesabiCoz(metin: string): KayitliHesap | null {
  return hesapNotunuCoz(metin);
}

export const tabloAdi = (tablo: string): string => RESMI_TABLOLAR.find((t) => t.ad === tablo)?.baslik ?? "Resmî tablo";

const ANAHTAR = "kcd2:hesapAktar";

/** Handed from the note to the calculator through this tab only; read once by the calculator that opens. */
export function hesapAktarYaz(k: KayitliHesap): void {
  try {
    sessionStorage.setItem(ANAHTAR, JSON.stringify(k));
  } catch { /* a closed store: the calculator opens empty */ }
}
export function hesapAktarOku(id: string): KayitliHesap | null {
  try {
    const m = sessionStorage.getItem(ANAHTAR);
    if (!m) return null;
    const k = JSON.parse(m) as KayitliHesap;
    return k.id === id ? k : null;
  } catch {
    return null;
  }
}
export function hesapAktarSil(): void {
  try {
    sessionStorage.removeItem(ANAHTAR);
  } catch { /* nothing to remove */ }
}
