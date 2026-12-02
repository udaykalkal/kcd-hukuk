import { RESMI_TABLOLAR } from "../../../alan/hukuk/sorgular";
import { digerHesap, isCezaHesabi } from "../../../servis/hesapIsCeza";
import { HESAP_GRUPLARI } from "./katalog";

/** A calculation read back from the note it was saved as. */
export interface KayitliHesap {
  /** The calculator's id (opens with `#hukuk?s=hesap&modul=<id>`). */
  id: string;
  /** The inputs as they were typed, by field name; only the fields the note names. */
  girdi: Record<string, string>;
  /** The saved result line ("Sonuç: …"), kept to stand beside the new one. */
  eskiSonuc: string;
}

/**
 * The note GenelHesap saves is plain text: "<name> hesabı", "Sonuç: …", then one "<label> = <value>" line per input. This reads
 * those lines back, so the same calculator can be opened with the same inputs. Another kind of note gives null; nothing is guessed.
 */
export function kayitliHesabiCoz(metin: string): KayitliHesap | null {
  const satirlar = metin.split("\n");
  const ilk = (satirlar[0] ?? "").trim();
  if (!ilk.endsWith(" hesabı")) return null;
  const ad = ilk.slice(0, -" hesabı".length);
  const kart = HESAP_GRUPLARI.flatMap((g) => g.var).find((k) => k.ad === ad);
  const tanim = kart ? (isCezaHesabi(kart.id) ?? digerHesap(kart.id)) : undefined;
  if (!kart || !tanim) return null;
  const girdi: Record<string, string> = {};
  for (const s of satirlar.slice(1)) {
    const i = s.indexOf(" = ");
    if (i < 1) continue;
    const alan = tanim.alanlar.find((a) => a.etiket === s.slice(0, i).trim());
    if (alan) girdi[alan.ad] = s.slice(i + 3).trim();
  }
  if (Object.keys(girdi).length === 0) return null;
  return { id: kart.id, girdi, eskiSonuc: (satirlar.find((s) => s.startsWith("Sonuç: ")) ?? "").slice("Sonuç: ".length) };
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
