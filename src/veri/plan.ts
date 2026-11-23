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
  | { tur: "ekle"; sekme: SekmeRef; kayitNo: KayitNo; degerler: Record<string, Deger> }
  | { tur: "sil"; ref: RowRef; mod: "silinenler" | "durum" | "temizle"; /** The reason written to SİLİNENLER (default "Silindi"). `temizle` is the second half of a move: the row is emptied, nothing is logged. */ neden?: string }
  | { tur: "tasi"; ref: RowRef; hedef: SekmeRef }
  | { tur: "sekmeAc"; dosya: string; ad: string; sema: string }
  | { tur: "hucre"; dosya: string; sekmeId: number; adres: string; once: Deger; sonra: Deger }
  | { tur: "satirAc"; dosya: string; sekmeId: number; satir: number };

export interface Plan {
  komutId: string;
  ad: string;
  kim: string;
  at: string;
  adimlar: Adim[];
  kirli: RowRef[];
}
