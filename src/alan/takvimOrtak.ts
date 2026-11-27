import { baslikNorm } from "../cekirdek/metin";
import { katla } from "./ortak";

/** The kinds of record that can have a Calendar entry. */
export type TakvimTuru = "durusma" | "toplanti" | "gorev" | "sure";

/** The Calendar event a record should have: the reconciler makes the real one equal to this (docs/MIMARI.md §7). */
export interface Istenen {
  takvim: string;
  baslik: string;
  yer: string;
  baslangic: string;
  bitis: string;
  tumGun: boolean;
  saatDilimi: "Europe/Istanbul";
  aciklama: string;
  katilimcilar: string[];
  /** Google's colour id of the kind. */
  renk: string;
  /** The line the reconciler finds the event by when the id is lost (K-224). */
  isaret: string;
  /** A finished record's event is only brought up to date when it exists; none is made for it. */
  yalnizVarsa?: true;
  /** A hearing whose day is past: only an entry still standing on this day or later is brought back to the record's day. */
  yalnizGunuIleride?: string;
}

/** What the reconciler is told about a record: the event, or why there is none to make. */
export type IstenenSonuc = Istenen | "yok" | "dokunma" | "takvim_yok";

/**
 * Google Calendar colour ids per kind, the nearest to the app's kind tones (U9, one map for the app and Calendar):
 * Duruşma Deniz = Basil (10), Süre Kiremit = Tangerine (6), Görev Kum = Banana (5), Toplantı Gök = Peacock (7),
 * Arabuluculuk Gül = Flamingo (4). Tebligat has no tone of its own: Graphite (8).
 */
export const RENK = { durusma: "10", toplanti: "7", sure: "6", gorev: "5", arabuluculuk: "4", tebligat: "8" } as const;

/** The marker line every event of ours carries; the record's number and the kind. */
export const isaretSatiri = (kayitNo: string, tur: TakvimTuru): string => `KCD-ID: ${kayitNo}/m-${tur}`;

/** The büro's calendars as the connection file binds them. */
export interface TakvimTanimi {
  takvimler: Readonly<Record<string, { durusma?: string; gorev?: string }>>;
  saltOkunur: readonly string[];
  anaBuro: string;
  burolar: readonly { kod: string; ad: string }[];
}

/**
 * Which calendar a record of this kind goes to: duruşma and toplantı to the büro's duruşma calendar, görev and süre to
 * its görev calendar; a büro with only one calendar sends everything to it. `null` when none is bound or the one bound
 * may not be written (the record is unaffected).
 */
export function takvimSec(t: TakvimTanimi | null | undefined, buro: string, tur: TakvimTuru): string | null {
  if (!t) return null;
  const kod = buro || t.anaBuro;
  const anahtar = Object.keys(t.takvimler).find((k) => baslikNorm(k) === baslikNorm(kod));
  const c = anahtar ? t.takvimler[anahtar] : undefined;
  const rol = tur === "durusma" || tur === "toplanti" ? "durusma" : "gorev";
  const id = c?.[rol] ?? c?.[rol === "durusma" ? "gorev" : "durusma"] ?? null;
  return id && !t.saltOkunur.includes(id) ? id : null;
}

/** The büro's name for the first description line. */
export function buroAdi(t: TakvimTanimi | null | undefined, buro: string): string {
  const kod = buro || t?.anaBuro || "";
  return t?.burolar.find((x) => baslikNorm(x.kod) === baslikNorm(kod))?.ad ?? kod;
}

/** Every calendar the program may write: where an event with our marker can be looked for. */
export function yazilabilirTakvimler(t: TakvimTanimi | null | undefined): string[] {
  if (!t) return [];
  const hepsi = Object.values(t.takvimler).flatMap((c) => [c.durusma, c.gorev].filter((x): x is string => Boolean(x)));
  return [...new Set(hepsi)].filter((x) => !t.saltOkunur.includes(x));
}

/** E-mails of the named teammates, in the order named, each once; a name the team list does not know is skipped. */
export function davetliler(adlar: readonly string[], ekipEposta: Readonly<Record<string, string>>): string[] {
  const cikti: string[] = [];
  for (const a of adlar) {
    const k = Object.keys(ekipEposta).find((x) => katla(x) === katla(a));
    const e = k ? ekipEposta[k] : undefined;
    if (e && !cikti.includes(e)) cikti.push(e);
  }
  return cikti;
}

export const gunSonra = (iso: string): string => new Date(new Date(`${iso}T12:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);

/** A day and an hour is one hour long (it ends at 23:59 at the latest); a day alone is an all-day entry. */
export function zamanAraligi(gun: string, saat: string): { baslangic: string; bitis: string; tumGun: boolean } {
  if (!saat) return { baslangic: gun, bitis: gunSonra(gun), tumGun: true };
  const s = Number(saat.slice(0, 2));
  return { baslangic: `${gun}T${saat}:00`, bitis: s >= 23 ? `${gun}T23:59:00` : `${gun}T${String(s + 1).padStart(2, "0")}:${saat.slice(3)}:00`, tumGun: false };
}

/**
 * The AYRINTI cell with one key set (an empty value removes it). `null` when the cell holds something that is not a JSON
 * object: it is never overwritten (the other keys would be lost).
 */
export function ayrintiAnahtariYaz(ham: string | null | undefined, anahtar: string, deger: string): string | null {
  const metin = (ham ?? "").trim();
  let nesne: Record<string, unknown> = {};
  if (metin !== "") {
    try {
      const j = JSON.parse(metin) as unknown;
      if (j === null || typeof j !== "object" || Array.isArray(j)) return null;
      nesne = j as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  if (deger === "") delete nesne[anahtar];
  else nesne[anahtar] = deger;
  return Object.keys(nesne).length ? JSON.stringify(nesne) : "";
}
