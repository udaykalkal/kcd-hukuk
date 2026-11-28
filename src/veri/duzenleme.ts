import type { Deger, RowRef } from "../cekirdek/kayit";
import { yazilacak } from "./hucre";
import type { SekmeBaglami } from "./sekmeOku";

/** One cell to bring to `sonra`, with what it held when this attempt read it. */
export interface Duzenleme {
  tab: SekmeBaglami;
  satir: number;
  sutun: number;
  alan: string;
  tur: string | undefined;
  sonra: Deger;
  /** Canonical form of `sonra`, for the read-back. */
  beklenen: string;
  /** Canonical form of the cell as read. Empty for a new row. */
  eski: string;
  kayitNo: string;
  /** `numara`: the row is found by its kayıt no. `sabit`: a new log row at a fixed place. */
  kimlik: "numara" | "sabit";
  yeni: boolean;
  ref: RowRef | null;
  /** The emptying half of a move: written after everything else, and proved by the cell being empty at its row. */
  temizle?: boolean;
  /** A cell of a year grid, found by position: no row identity to check. */
  izgara?: boolean;
}

export function araliklar(d: readonly Duzenleme[]): { tab: SekmeBaglami; satir: number; baslangic: number; degerler: Deger[] }[] {
  const sirali = [...d].sort((a, b) => a.tab.sekmeId - b.tab.sekmeId || a.satir - b.satir || a.sutun - b.sutun);
  const cikti: { tab: SekmeBaglami; satir: number; baslangic: number; degerler: Deger[] }[] = [];
  for (const e of sirali) {
    const son = cikti[cikti.length - 1];
    // a null target means "empty the cell" (an undo puts back what was there): the database skips a null, so send ""
    const v = yazilacak(e.tur, e.sonra ?? "");
    if (son && son.tab.sekmeId === e.tab.sekmeId && son.satir === e.satir && son.baslangic + son.degerler.length === e.sutun) son.degerler.push(v);
    else cikti.push({ tab: e.tab, satir: e.satir, baslangic: e.sutun, degerler: [v] });
  }
  return cikti;
}
