import { kurusOku, type Kurus } from "../../cekirdek/para";
import { tarihOku } from "../../cekirdek/tarih";
import { EVRELER, type Evre } from "../hesap/icra/dosya";
import { dosyaNotlari } from "../kayit/sorgular";
import type { OfisFotografi } from "./sorgular";

/**
 * A debtor's payment on an icra file (decision D-1, task 20-K-12). It is the office's record of what the DEBTOR paid on the
 * file; it is never the office's own fee income (Mali "tahsilat") and never shown or counted in Mali.
 *
 * Where it lives: one row of NOTLAR, linked to the file, whose type column (`tur`) carries `borclu-odeme|<json>`: the same way
 * a saved calculation carries its table period (`hesap|<json>`, release 2.19). No tab and no column is added, no stored row is
 * rewritten, and an old backup restores as before (an old note simply has the plain type "not"). The note's text is a readable
 * sentence; the type column holds the data.
 */
export const BORCLU_TUR_ONEKI = "borclu-odeme|";

export const BORCLU_YERLERI = ["icra", "haricen"] as const;
export type BorcluYer = (typeof BORCLU_YERLERI)[number];

export interface BorcluOdemesi {
  /** The note's own number (N-0005). */
  kayitNo: string;
  /** `YYYY-MM-DD`. */
  gun: string;
  tutar: Kurus;
  /** The stage of the tahsil harcı (`once`, `sonra`, `satis`). */
  evre: Evre;
  /** Paid to the icra dairesi (`icra`) or outside the office of execution (`haricen`). */
  yer: BorcluYer;
  not: string;
}

/** What the type column stores (the amount in whole kuruş). */
export interface BorcluVeri {
  gun: string;
  tutar: number;
  evre: Evre;
  yer: BorcluYer;
  not?: string;
}

export const borcluTuru = (v: BorcluVeri): string => BORCLU_TUR_ONEKI + JSON.stringify({ gun: v.gun, tutar: v.tutar, evre: v.evre, yer: v.yer, ...(v.not ? { not: v.not } : {}) });

export const borcluOdemesiMi = (tur: string): boolean => tur.startsWith(BORCLU_TUR_ONEKI);

const EVRE_IDLERI: readonly string[] = EVRELER.map((e) => e.id);
export const evreAdi = (e: Evre): string => EVRELER.find((x) => x.id === e)?.ad ?? e;

/** The data of a note's type value, or null for any other type or a value that does not read exactly (nothing is guessed). */
export function borcluVerisi(tur: string): BorcluVeri | null {
  if (!borcluOdemesiMi(tur)) return null;
  try {
    const j = JSON.parse(tur.slice(BORCLU_TUR_ONEKI.length)) as Partial<BorcluVeri> | null;
    if (!j || typeof j.gun !== "string" || !tarihOku(j.gun).ok || !/^\d{4}-\d{2}-\d{2}$/.test(j.gun)) return null;
    if (typeof j.tutar !== "number" || !Number.isInteger(j.tutar) || j.tutar <= 0) return null;
    if (typeof j.evre !== "string" || !EVRE_IDLERI.includes(j.evre)) return null;
    if (j.yer !== "icra" && j.yer !== "haricen") return null;
    if (j.not !== undefined && typeof j.not !== "string") return null;
    return { gun: j.gun, tutar: j.tutar, evre: j.evre as Evre, yer: j.yer, ...(j.not ? { not: j.not } : {}) };
  } catch {
    return null;
  }
}

/** The readable sentence of a note ("Borçlu ödemesi · 12.03.2026 · 5.000,00 TL · Haciz öncesi · İcra dairesine ödendi · …"). */
export function borcluMetni(v: BorcluVeri, tl: string): string {
  const [y, a, g] = v.gun.split("-");
  return ["Borçlu ödemesi", `${g}.${a}.${y}`, `${tl} TL`, evreAdi(v.evre), v.yer === "haricen" ? "Haricen ödendi" : "İcra dairesine ödendi", v.not ?? ""].filter(Boolean).join(" · ");
}

/** The debtor payments of one icra file, oldest first (a removed note, and a note that does not read exactly, are left out). */
export function borcluOdemeleri(foto: OfisFotografi, dosyaNo: string): BorcluOdemesi[] {
  const sonuc: BorcluOdemesi[] = [];
  for (const n of dosyaNotlari(foto.notlar, dosyaNo, [...foto.emekli])) {
    const v = borcluVerisi(n.tur ?? "");
    if (v) sonuc.push({ kayitNo: n.kayit, gun: v.gun, tutar: v.tutar as Kurus, evre: v.evre, yer: v.yer, not: v.not ?? "" });
  }
  return sonuc.sort((a, b) => a.gun.localeCompare(b.gun) || a.kayitNo.localeCompare(b.kayitNo));
}

/** An amount typed as money ("5.000,00") in whole kuruş; null when it is not a positive amount. */
export function borcluTutari(ham: string | number): Kurus | null {
  const k = kurusOku(ham);
  return k.ok && k.deger > 0 ? k.deger : null;
}
