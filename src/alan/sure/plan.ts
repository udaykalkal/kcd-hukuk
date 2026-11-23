import type { HataKodu } from "../../cekirdek/hata";
import type { Deger, KayitNo } from "../../cekirdek/kayit";
import type { Reddet } from "../../cekirdek/sure";
import type { Adim as OrtakAdim, Hucre, Plan, SekmeRef as OrtakSekme } from "../../veri/plan";

export type { Reddet, Hucre };

export interface SekmeRef extends OrtakSekme {
  tur: string;
}

export type Adim =
  | Extract<OrtakAdim, { tur: "yaz" }>
  | { tur: "ekle"; sekme: SekmeRef; kayitNo: KayitNo; degerler: Record<string, Deger> };

/** The one Plan, plus the calculator warnings for this save. */
export interface SurePlan extends Omit<Plan, "adimlar"> {
  adimlar: Adim[];
  uyarilar: HataKodu[];
}

export function planMi(s: SurePlan | Reddet): s is SurePlan {
  return "adimlar" in s;
}

export function noYap(s: string): KayitNo {
  return s as KayitNo;
}
