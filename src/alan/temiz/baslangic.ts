/**
 * The office's clean start date: what is MISSING in a record (a hearing result, a data finding, an empty field, an unmatched
 * row) is nagged about only when the record's own date is on or after it. Older records are never removed or hidden from
 * search; they just stop appearing in the "please fill in" counters. Money and deadline signals do not use this.
 */

/** The AYARLAR key that holds it (office-wide, a `YYYY-AA-GG` JSON string). */
export const AYAR_ANAHTARI = "temizBaslangic";
/** The day the clean start went live. */
export const VARSAYILAN_BASLANGIC = "2026-11-26"; // yil-izinli: the day the clean start was introduced: default for an office with no setting

const ISTANBUL_MS = 3 * 3_600_000;

function takvimdeVar(y: number, a: number, g: number): boolean {
  const d = new Date(Date.UTC(y, a - 1, g));
  return d.getUTCFullYear() === y && d.getUTCMonth() === a - 1 && d.getUTCDate() === g;
}

/** A date as `YYYY-AA-GG` in the office's (Istanbul) calendar, or "" when it cannot be read. */
export function gunuCoz(t: string | undefined | null): string {
  const s = (t ?? "").trim();
  if (s === "") return "";
  const tr = /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s|$)/.exec(s);
  if (tr) {
    const [g, a, y] = [Number(tr[1]), Number(tr[2]), Number(tr[3])];
    return takvimdeVar(y, a, g) ? `${y}-${String(a).padStart(2, "0")}-${String(g).padStart(2, "0")}` : "";
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s](\d{2}:\d{2}.*))$/.exec(s);
  if (!iso) return "";
  const [y, a, g] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  if (!takvimdeVar(y, a, g)) return "";
  // an instant with a zone is moved to the Istanbul day; a bare date or local time is already the office's day
  if (iso[4] !== undefined && /(Z|[+-]\d{2}:?\d{2})$/i.test(iso[4])) {
    const ms = Date.parse(s.replace(" ", "T"));
    return Number.isNaN(ms) ? "" : new Date(ms + ISTANBUL_MS).toISOString().slice(0, 10);
  }
  return `${iso[1]}-${iso[2]}-${iso[3]}`;
}

/** The stored setting, or the default when nothing valid is stored. */
export function baslangicOku(ayar: unknown): string {
  return typeof ayar === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ayar.trim()) && gunuCoz(ayar) !== "" ? ayar.trim() : VARSAYILAN_BASLANGIC;
}

/** True when the record's own date is on or after the start date. No date, or one that cannot be read, is old. */
export function yeniMi(kayitTarihi: string | undefined | null, baslangic: string = VARSAYILAN_BASLANGIC): boolean {
  const g = gunuCoz(kayitTarihi);
  return g !== "" && g >= baslangicOku(baslangic);
}
