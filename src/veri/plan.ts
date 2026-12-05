import type { Deger, KayitNo, RowRef } from "../cekirdek/kayit";

/** Shared fields of the one Plan (docs/MIMARI.md §3). Slices may add fields; they may not replace these. */
export const PLAN_ANAHTAR = ["komutId", "ad", "kim", "at", "adimlar", "kirli"] as const;

export interface Hucre {
  alan: string;
  once: Deger;
  sonra: Deger;
}

export interface SekmeRef {
  dosya: string;
  sekmeId: number;
}

export type Adim =
  | { tur: "yaz"; ref: RowRef; hucreler: Hucre[] }
  /** `gunluk`: the activity line of the plan. It is written last, never undone, and never counts as the plan's own new record. */
  | { tur: "ekle"; sekme: SekmeRef; kayitNo: KayitNo; degerler: Record<string, Deger>; gunluk?: boolean }
  | { tur: "sil"; ref: RowRef; mod: "silinenler" | "durum" | "temizle"; /** The reason written to SİLİNENLER (default "Silindi"). `temizle` is the second half of a move: the row is emptied, nothing is logged. */ neden?: string; /** "Geri al" may bring this removed record back. Only for a removal that changed nothing but its own row. */ geriAlinir?: true }
  | { tur: "tasi"; ref: RowRef; hedef: SekmeRef }
  | { tur: "sekmeAc"; dosya: string; ad: string; sema: string }
  | { tur: "hucre"; dosya: string; sekmeId: number; adres: string; once: Deger; sonra: Deger; /** The field type, so 1.250,50 and 1250.5 compare as one amount. */ turu?: string }
  | { tur: "satirAc"; dosya: string; sekmeId: number; satir: number };

export interface Plan {
  komutId: string;
  ad: string;
  kim: string;
  at: string;
  adimlar: Adim[];
  kirli: RowRef[];
}
