import type { Getir } from "../google/oauth";

/**
 * The case-law machine sleeps when nobody works. While a page is open and visible it tells the relay so every few minutes
 * (`uyan`); the relay starts the machine if it is off. Here is what the page last learned, for the İçtihat screens.
 */
export type UykuDurumu = "bilinmiyor" | "baslatiliyor" | "isiniyor" | "hazir";

/** How often a visible page tells the relay that someone is working. */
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

/** One heartbeat. Never throws and never shows an error: a failed beat leaves what the page knew. */
export async function ictihatUyan(getir: Getir): Promise<void> {
  try {
    const y = await getir("/aktarici/ictihat/uyan", { method: "POST", headers: {} }); // katman: baslik-degil
    if (y.status !== 200) return;
    const g = (await y.json()) as { durum?: string };
    if (g.durum === "baslatiliyor" || g.durum === "isiniyor" || g.durum === "hazir" || g.durum === "bilinmiyor") uykuYaz(g.durum);
  } catch {
    /* the next beat tries again */
  }
}
