/**
 * Text that lives only on this computer: chats and unsaved drafts (docs/MIMARI.md §8, K-032, Q-08). They are never
 * a copy of a record. They are cleared on Çıkış, when another person takes the keyboard, and when older than 30 days.
 * The waiting list is NOT here: it stays until the end-of-session dialog (K-040).
 */
export const YASLANMA_GUN = 30;

/** One in-memory store of such text. The screens register theirs; the session never knows what is inside. */
export interface CihazMetniDeposu {
  /** Drops everything. Returns how many items went. */
  temizle(): number;
  /** Drops items older than `gun` days (an item with no known age counts as old). Returns how many went. */
  yasliTemizle(simdi: Date, gun: number): number;
}

export type TemizlikOlayi = "cikis" | "profil_degisti" | "acilis" | "zaman";

/** Çıkış and a change of person empty everything; opening and the clock only drop what is old. */
export function olayKapsami(olay: TemizlikOlayi): "hepsi" | "yaslilar" {
  return olay === "cikis" || olay === "profil_degisti" ? "hepsi" : "yaslilar";
}

/** Older than `gun` whole days. No time on record (undefined, NaN) is treated as old: unknown text is not kept. */
export function yasliMi(at: number | undefined, simdi: Date, gun: number = YASLANMA_GUN): boolean {
  if (at === undefined || !Number.isFinite(at)) return true;
  return simdi.getTime() - at > gun * 86_400_000;
}

export interface CihazMetni {
  kaydet(d: CihazMetniDeposu): () => void;
  olay(olay: TemizlikOlayi, simdi: Date): number;
}

export function cihazMetniKur(): CihazMetni {
  const depolar = new Set<CihazMetniDeposu>();
  return {
    kaydet(d) {
      depolar.add(d);
      return () => void depolar.delete(d);
    },
    olay(olay, simdi) {
      let n = 0;
      for (const d of depolar) n += olayKapsami(olay) === "hepsi" ? d.temizle() : d.yasliTemizle(simdi, YASLANMA_GUN);
      return n;
    },
  };
}
