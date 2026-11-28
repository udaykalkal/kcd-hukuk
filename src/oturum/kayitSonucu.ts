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
