import { tabloDegeri } from "../../../alan/hukuk/sorgular";

/**
 * The screen's own reading of what a saved calculation stored (the note's type value `hesap|<json>`, written by
 * `src/alan/hukuk/hesapDonemi.ts`). Kept here because a screen may import the core only through its query files; request
 * R-UB5 asks for those two functions to be re-exported there, and then this file goes.
 */
export const HESAP_ONEKI = "hesap|";
export interface Okuma {
  tablo: string;
  gun: string;
  bas: string;
  bit?: string;
}
type Depo = Parameters<typeof tabloDegeri>[0];
const gun = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);

/** The type value for `notEkle`: the plain "not" when nothing dated was read. */
export const hesapTuru = (okumalar: readonly Okuma[]): string => (okumalar.length ? HESAP_ONEKI + JSON.stringify(okumalar) : "not");

/** What the note stored; null for an old note, another type or a broken value. */
export function okumalariOku(tur: string): Okuma[] | null {
  if (!tur.startsWith(HESAP_ONEKI)) return null;
  try {
    const j = JSON.parse(tur.slice(HESAP_ONEKI.length)) as unknown;
    if (!Array.isArray(j) || j.length === 0) return null;
    const cikti: Okuma[] = [];
    for (const x of j as Partial<Okuma & { alan: string }>[]) {
      if (typeof x?.tablo !== "string" || !gun(x.gun) || !gun(x.bas) || (x.bit !== undefined && !gun(x.bit)) || (x.alan !== undefined && typeof x.alan !== "string")) return null;
      cikti.push({ tablo: x.tablo, gun: x.gun, bas: x.bas, ...(x.bit ? { bit: x.bit } : {}), ...(x.alan ? { alan: x.alan } : {}) } as Okuma);
    }
    return cikti;
  } catch {
    return null;
  }
}

/** The table whose period was replaced since the note was saved, or null (unknown, unchanged, or the table can no longer answer). */
export function eskiyenTablo(depo: Depo, tur: string): string | null {
  for (const o of okumalariOku(tur) ?? []) {
    const t = tabloDegeri(depo, o.tablo, o.gun, (o as Okuma & { alan?: string }).alan);
    if (t && (t.donem.bas !== o.bas || t.donem.bit !== o.bit)) return o.tablo;
  }
  return null;
}
