import type { HataKodu } from "../cekirdek/hata";
import { baslikNorm } from "../cekirdek/metin";
import { liraMetni, type Kurus } from "../cekirdek/para";
import { guncellemeDamgasi, tarihOku } from "../cekirdek/tarih";
import type { Plan } from "../veri/plan";

/** What a command planner answers: a plan, or a refusal in plain data (docs/spec/oturum.md §0). */
export type KomutSonuc =
  | {
      durum: "plan";
      plan: Plan;
      /** Warnings that travel with the plan: shown after Kaydedildi, they never stop the save. */
      uyarilar: { kod: HataKodu; p?: Record<string, string> }[];
      /** The one activity line of this command (written by the shared builder with the kayıtlar slice). */
      etkinlik: string;
    }
  | { durum: "reddedildi"; kod: HataKodu; alanlar?: string[]; p?: Record<string, string> };

export const reddet = (kod: HataKodu, alanlar?: string[], p?: Record<string, string>): KomutSonuc => ({ durum: "reddedildi", kod, ...(alanlar ? { alanlar } : {}), ...(p ? { p } : {}) });

/** The Turkish fold the sheets use for comparing names: case, spaces and the Turkish letters do not matter. */
export const katla = (s: string): string => baslikNorm(s);

/** An 11-digit run is a T.C. kimlik number and never reaches a sheet (K-218). */
export const tcVarMi = (s: string): boolean => /(?<!\d)\d{11}(?!\d)/.test(s);

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** A date given as ISO `YYYY-AA-GG`, real, and (when `gelecekRed`) not after `bugun`. The dotted text of the screen is not accepted here. */
export function tarihGecerli(girdi: string, bugun: string, gelecekRed = true): boolean {
  if (!ISO.test(girdi)) return false;
  const t = tarihOku(girdi);
  if (!t.ok || t.deger !== girdi) return false;
  return !gelecekRed || girdi <= bugun;
}

/** `2026-11-23` → `23.11.2026`: how a date is written into a cell. */
export function trTarih(iso: string): string {
  const [y, a, g] = iso.split("-");
  return `${g}.${a}.${y}`;
}

/** Money is an integer of kuruş; anything else is refused before it can be rounded. */
export function paraHatasi(k: number): HataKodu | null {
  if (!Number.isInteger(k)) return "para_ondalik";
  if (k < 0) return "gecersiz_tutar";
  return null;
}

/** `Kurus` → the text the lawyer reads in the cell (`12.500,50`). */
export const paraHucre = (k: number): string => liraMetni(k as Kurus);

export const epostaGecerli = (s: string): boolean => s.split(/[,;]/).map((x) => x.trim()).filter(Boolean).every((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));

/** The stamp every touched row gets (docs/sozlesme/genel.md §4). */
export const damga = (simdi: Date, kim: string): string => guncellemeDamgasi(simdi, kim);
