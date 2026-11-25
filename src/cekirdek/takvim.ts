/** An event as the program sees it. `baslangic` / `bitis` are `YYYY-AA-GGTSS:DD:00` (Istanbul), or a plain date for an all-day event. */
export interface TakvimOlay {
  id: string;
  takvim: string;
  baslik: string;
  yer: string;
  baslangic: string;
  bitis: string;
  tumGun: boolean;
  aciklama: string;
  katilimcilar: string[];
  /** Google's colour id of the event (the kind's colour); empty when it has none. */
  renk?: string;
  /** A recurring event is never a hearing (K-225). */
  tekrarli: boolean;
}

/** What is written: the same event without an id. */
export type TakvimGirdi = Omit<TakvimOlay, "id" | "tekrarli">;
