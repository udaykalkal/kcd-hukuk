/**
 * Pure maths of every divider, column and window size in the program: clamp, snap to a collapsed strip, keyboard steps,
 * what is remembered. No browser objects here; the kit parts (`src/ui/ds/Ayirici.tsx`, `Tablo.tsx`) call these.
 */

export interface BolmeAyari {
  varsayilan: number;
  /** smallest OPEN size */
  min: number;
  max: number;
  /** size of the collapsed strip; absent = this divider cannot collapse */
  seritBoy?: number;
}

export interface BolmeDurumu {
  deger: number;
  kapali: boolean;
}

/** a drag this far (px) under the smallest open size snaps to the strip */
export const KAPANMA_ESIGI_PX = 24;
/** one arrow key press moves a divider this many px */
export const KLAVYE_ADIMI_PX = 16;

export function kisitla(d: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, d));
}

export function ilkDurum(a: BolmeAyari): BolmeDurumu {
  return { deger: a.varsayilan, kapali: false };
}

/** the stored text back into a state; anything damaged or out of range falls back to the default */
export function durumOku(ham: string | null, a: BolmeAyari): BolmeDurumu {
  if (ham === null) return ilkDurum(a);
  try {
    const h = JSON.parse(ham) as { d?: unknown; k?: unknown } | null;
    if (!h || typeof h.d !== "number" || !Number.isFinite(h.d)) return ilkDurum(a);
    return { deger: kisitla(h.d, a.min, a.max), kapali: a.seritBoy !== undefined && h.k === true };
  } catch {
    return ilkDurum(a);
  }
}

export function durumYaz(d: BolmeDurumu): string {
  return JSON.stringify({ d: Math.round(d.deger * 100) / 100, k: d.kapali });
}

/** the size the panel really takes now */
export function etkinBoy(d: BolmeDurumu, a: BolmeAyari): number {
  return d.kapali && a.seritBoy !== undefined ? a.seritBoy : d.deger;
}

/**
 * A drag. `dx` is how far the pointer moved since the press (px, right positive), `yon` is the side the panel sits on
 * ("sol": the panel is left of the handle, so dragging right grows it), `birimPx` is how many px one unit is
 * (1 for px sizes, container width / 100 for percent sizes).
 */
export function surukleSonucu(baslangic: BolmeDurumu, dx: number, yon: "sol" | "sag", birimPx: number, a: BolmeAyari): BolmeDurumu {
  const esik = KAPANMA_ESIGI_PX / birimPx;
  const baslangicDegeri = baslangic.kapali ? a.min - esik : baslangic.deger;
  const ham = baslangicDegeri + (yon === "sol" ? dx : -dx) / birimPx;
  if (a.seritBoy !== undefined && ham < a.min - esik) return { deger: kisitla(baslangic.deger, a.min, a.max), kapali: true };
  return { deger: kisitla(ham, a.min, a.max), kapali: false };
}

/** A key on the focused divider: arrows move 16 px, Home/End go to the ends, Enter collapses or opens. null = key not ours. */
export function klavyeSonucu(d: BolmeDurumu, tus: string, yon: "sol" | "sag", birimPx: number, a: BolmeAyari): BolmeDurumu | null {
  const adim = KLAVYE_ADIMI_PX / birimPx;
  const buyut = yon === "sol" ? "ArrowRight" : "ArrowLeft";
  const kucult = yon === "sol" ? "ArrowLeft" : "ArrowRight";
  if (tus === "Enter") return a.seritBoy === undefined ? null : { deger: d.deger, kapali: !d.kapali };
  if (tus === "Home") return { deger: a.min, kapali: false };
  if (tus === "End") return { deger: a.max, kapali: false };
  if (tus === buyut) return { deger: kisitla(d.deger + (d.kapali ? 0 : adim), a.min, a.max), kapali: false };
  if (tus === kucult) return d.kapali ? d : { deger: kisitla(d.deger - adim, a.min, a.max), kapali: false };
  return null;
}

/* ---------- table columns ---------- */

export interface TabloDurumu {
  /** column id → width in px, only for columns the person dragged */
  genislik: Record<string, number>;
  /** column ids the person hid */
  gizli: string[];
}

export const SUTUN_MIN_PX = 56;
export const SUTUN_MAX_PX = 720;

export function sutunGenisligi(baslangic: number, dx: number): number {
  return Math.round(kisitla(baslangic + dx, SUTUN_MIN_PX, SUTUN_MAX_PX));
}

export function tabloOku(ham: string | null, kimlikler: readonly string[]): TabloDurumu {
  const bos: TabloDurumu = { genislik: {}, gizli: [] };
  if (ham === null) return bos;
  try {
    const h = JSON.parse(ham) as { g?: Record<string, unknown>; h?: unknown } | null;
    const genislik: Record<string, number> = {};
    for (const [k, v] of Object.entries(h?.g ?? {})) if (kimlikler.includes(k) && typeof v === "number" && Number.isFinite(v)) genislik[k] = Math.round(kisitla(v, SUTUN_MIN_PX, SUTUN_MAX_PX));
    const gizli = Array.isArray(h?.h) ? (h.h as unknown[]).filter((k): k is string => typeof k === "string" && kimlikler.includes(k)) : [];
    // a table with no visible column is never kept
    return { genislik, gizli: gizli.length >= kimlikler.length ? [] : gizli };
  } catch {
    return bos;
  }
}

export function tabloYaz(d: TabloDurumu): string {
  return JSON.stringify({ g: d.genislik, h: d.gizli });
}

/** show or hide one column; the last visible column cannot be hidden */
export function sutunDegistir(d: TabloDurumu, id: string, tumu: readonly string[]): TabloDurumu {
  if (d.gizli.includes(id)) return { ...d, gizli: d.gizli.filter((k) => k !== id) };
  if (tumu.filter((k) => !d.gizli.includes(k)).length <= 1) return d;
  return { ...d, gizli: [...d.gizli, id] };
}

/* ---------- row density ---------- */

export const YOGUNLUKLAR = [
  { id: "siki", ad: "Sıkı", px: 32 },
  { id: "rahat", ad: "Rahat", px: 40 },
  { id: "genis", ad: "Geniş", px: 48 },
] as const;
export type YogunlukId = (typeof YOGUNLUKLAR)[number]["id"];
export const VARSAYILAN_YOGUNLUK: YogunlukId = "rahat";

export function yogunlukOku(ham: string | null): YogunlukId {
  return YOGUNLUKLAR.find((y) => y.id === ham)?.id ?? VARSAYILAN_YOGUNLUK;
}

/* ---------- Takvim hour height ---------- */

export const SAAT_MIN_PX = 40;
export const SAAT_MAX_PX = 72;
export const SAAT_ADIMI_PX = 4;
export const SAAT_VARSAYILAN_PX = 44;

/** ⌘+ / ⌘− / ⌘0 on the grid: the new hour height, or null when the key is not a zoom key */
export function saatYuksekligi(simdiki: number, tus: string): number | null {
  if (tus === "+" || tus === "=") return kisitla(simdiki + SAAT_ADIMI_PX, SAAT_MIN_PX, SAAT_MAX_PX);
  if (tus === "-" || tus === "_") return kisitla(simdiki - SAAT_ADIMI_PX, SAAT_MIN_PX, SAAT_MAX_PX);
  if (tus === "0") return SAAT_VARSAYILAN_PX;
  return null;
}
