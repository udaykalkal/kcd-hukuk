import { hataMetni } from "../cekirdek/hata";
import type { Yanit } from "../cekirdek/yanit";
import type { KomutYaniti } from "./komutKos";

/**
 * What a command's answer lets a screen do (audit F02): "not refused" is not "saved". Every screen asks one of these
 * three, never the answer's own word.
 */

/** Saved: written and read back. Only now may a screen say "kaydedildi", mark a paper approved, or the like. */
export const kaydedildi = (y: KomutYaniti | null): boolean => y?.yanit.durum === "yazildi";

/**
 * Taken: saved, or kept on the waiting list (waiting, partly written, or a clash the person decides). The form may close,
 * because nothing typed is lost; it says nothing about "saved".
 */
export const alindi = (y: KomutYaniti | null): y is KomutYaniti & { readonly _alindi: true } => y !== null && y.yanit.durum !== "reddedildi";

/** Ends up written with nobody doing anything: saved, waiting or partly written. A clash does not. */
export const kendiYazilir = (y: KomutYaniti | null): boolean => y !== null && (y.yanit.durum === "yazildi" || y.yanit.durum === "bekliyor" || y.yanit.durum === "kismen");

/**
 * The result contract (R 8-B): the ONE place that reads a command answer's own status word. A screen calls these and never
 * writes `yanit.durum` itself (`araclar/katman.mjs` fails the build if it does).
 */
export type KayitDurumu = "yazildi" | "bekliyor" | "cakisma" | "reddedildi";

export interface KayitSonucu {
  /** `kismen` (partly written) is "waiting": the rest is retried from the waiting list. */
  durum: KayitDurumu;
  /** The sentence a screen shows for this answer. */
  cumle: string;
  /** The window may close: nothing typed is lost (saved, waiting, or a clash the person decides). */
  kapanabilir: boolean;
}

/** Saved / waiting / clash / refused, with the sentence to show and whether the window may close. `null` when there is no answer. */
export function kayitSonucu(y: KomutYaniti | null | undefined): KayitSonucu | null {
  if (!y) return null;
  const a = y.yanit;
  if (a.durum === "yazildi") return { durum: "yazildi", cumle: "Kaydedildi.", kapanabilir: true };
  if (a.durum === "reddedildi") return { durum: "reddedildi", cumle: hataMetni(a.kod, a.p), kapanabilir: false };
  if (a.durum === "cakisma") return { durum: "cakisma", cumle: "Kayıtta başka bir değişiklik var: sizinki henüz kaydedilmedi; Yazılmayı bekleyenler listesinden karar verin.", kapanabilir: true };
  return { durum: "bekliyor", cumle: "Kaydedilmeyi bekliyor: Yazılmayı bekleyenler listesinde.", kapanabilir: true };
}

/** The refusal's code and its words' parts, or null when the answer is not a refusal. */
export function redKodu(y: KomutYaniti | null | undefined): { kod: Extract<Yanit, { durum: "reddedildi" }>["kod"]; p?: Record<string, string>; alanlar?: string[] } | null {
  const a = y?.yanit;
  return a?.durum === "reddedildi" ? { kod: a.kod, ...(a.p ? { p: a.p } : {}), ...(a.alanlar ? { alanlar: a.alanlar } : {}) } : null;
}

/** Refused: nothing was written and nothing is waiting. */
export const reddedildi = (y: KomutYaniti | null | undefined): boolean => y?.yanit.durum === "reddedildi";

/** The id of the command that is waiting (what the waiting list knows it by); empty when nothing waits because it was refused. */
export const bekleyenKomutNo = (y: KomutYaniti): string => (y.yanit.durum === "reddedildi" ? "" : y.yanit.komutId);

/** The raw answer narrowed by its kind, for the one screen that words every answer (`yanitGorunumu`). */
export const yazildiYaniti = (a: Yanit): a is Extract<Yanit, { durum: "yazildi" }> => a.durum === "yazildi";
export const reddedildiYaniti = (a: Yanit): a is Extract<Yanit, { durum: "reddedildi" }> => a.durum === "reddedildi";
export const cakismaYaniti = (a: Yanit): a is Extract<Yanit, { durum: "cakisma" }> => a.durum === "cakisma";
export const bekleyenYaniti = (a: Yanit): a is Extract<Yanit, { durum: "bekliyor" | "kismen" }> => a.durum === "bekliyor" || a.durum === "kismen";
export const kismenYaniti = (a: Yanit): a is Extract<Yanit, { durum: "kismen" }> => a.durum === "kismen";
