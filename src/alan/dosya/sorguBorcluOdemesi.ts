import type { Kurus } from "../../cekirdek/para";
import type { OfisFotografi } from "./sorgular";

/** A debtor's payment on an icra file (D-1). Read here; written by 20-K-12. */
export interface BorcluOdemesi {
  kayitNo: string;
  gun: string;
  tutar: Kurus;
  evre: string;
  yer: "icra" | "haricen";
  not: string;
}

/** The debtor payments of one icra file, oldest first. */
export function borcluOdemeleri(_foto: OfisFotografi, _dosyaNo: string): BorcluOdemesi[] {
  return [];
}
