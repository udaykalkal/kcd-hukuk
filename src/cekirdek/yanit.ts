import type { HataKodu } from "./hata";
import type { Deger, RowRef } from "./kayit";

export interface Red {
  kod: HataKodu;
  p?: Record<string, string>;
}

export type Sonuc<T> = { ok: true; deger: T } | ({ ok: false } & Red);

export const tamam = <T>(deger: T): Sonuc<T> => ({ ok: true, deger });
export const red = (kod: HataKodu, p?: Record<string, string>): Sonuc<never> =>
  p ? { ok: false, kod, p } : { ok: false, kod };

export interface Cakisma {
  ref: RowRef;
  alan: string;
  tablodaki: Deger;
  benimki: Deger;
}

/** The answer of every command: plain data, so it can be logged, stored and retried. Undo is `geriAl(komutId)`. */
export type Yanit<T = void> =
  | { durum: "yazildi"; komutId: string; deger?: T; uyarilar?: HataKodu[] }
  | { durum: "bekliyor"; komutId: string; kod: HataKodu }
  /** `yazilanDosyalar`: the files whose part was written and read back (the others still wait). */
  | { durum: "kismen"; komutId: string; kod: HataKodu; yazilanDosyalar?: string[] }
  | { durum: "cakisma"; komutId: string; cakismalar: Cakisma[] }
  | { durum: "reddedildi"; kod: HataKodu; alanlar?: string[]; p?: Record<string, string> };
