import type { Getir } from "../google/oauth";

/**
 * The case-law machine is switched ON and OFF by hand (owner, 26.11.2026). It never starts or stops by itself: the page only
 * READS its real state (`makineOku`) and a person's press on Aç / Kapat changes it (`makineAc`, `makineKapat`).
 * Here is what the page last learned, for the İçtihat screens.
 */
export type UykuDurumu = "bilinmiyor" | "kapali" | "kapaniyor" | "baslatiliyor" | "isiniyor" | "hazir";

/** How often the İçtihat screens read the state while they are open, and while the machine is changing. */
export const DURUM_MS = 20_000;
export const DEGISIRKEN_MS = 5_000;

/** How often a visible page tells the relay that someone is working (it only reports; the relay starts nothing). */
export const NABIZ_MS = 5 * 60_000;

let durum: UykuDurumu = "bilinmiyor";
const dinleyenler = new Set<() => void>();

export const uykuOku = (): UykuDurumu => durum;
export function uykuYaz(d: UykuDurumu): void {
  if (d === durum) return;
  durum = d;
  dinleyenler.forEach((f) => f());
}
export function uykuDinle(f: () => void): () => void {
  dinleyenler.add(f);
  return () => void dinleyenler.delete(f);
}
/** The machine is waking up or still warming: a search would have to wait. */
export const uyaniyorMu = (d: UykuDurumu): boolean => d === "baslatiliyor" || d === "isiniyor";
/** The machine is off or switching off: a search cannot run until someone presses Aç. */
export const kapaliMi = (d: UykuDurumu): boolean => d === "kapali" || d === "kapaniyor";
/** The state is changing: read it more often. */
export const degisiyorMu = (d: UykuDurumu): boolean => d === "baslatiliyor" || d === "isiniyor" || d === "kapaniyor";

const DURUMLAR: readonly string[] = ["bilinmiyor", "kapali", "kapaniyor", "baslatiliyor", "isiniyor", "hazir"];

async function cagir(getir: Getir, yol: string, yontem: "GET" | "POST"): Promise<void> { // katman: baslik-degil
  try {
    const y = await getir(`/aktarici/ictihat/${yol}`, { method: yontem, headers: {} }); // katman: baslik-degil
    if (y.status !== 200) return;
    const g = (await y.json()) as { durum?: string };
    if (typeof g.durum === "string" && DURUMLAR.includes(g.durum)) uykuYaz(g.durum as UykuDurumu);
  } catch {
    /* the next read tries again; a failed read leaves what the page knew */
  }
}

/** One heartbeat: reports only, starts nothing. Never throws. */
export const ictihatUyan = (getir: Getir): Promise<void> => cagir(getir, "uyan", "POST"); // katman: baslik-degil
/** Reads the machine's real state. Never throws. */
export const makineOku = (getir: Getir): Promise<void> => cagir(getir, "makine", "GET");
/** A person pressed Aç. */
export const makineAc = (getir: Getir): Promise<void> => cagir(getir, "makine/ac", "POST"); // katman: baslik-degil
/** A person pressed Kapat (after confirming). */
export const makineKapat = (getir: Getir): Promise<void> => cagir(getir, "makine/kapat", "POST"); // katman: baslik-degil
