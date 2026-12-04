import type { SeciliBelge } from "./BelgeSecici";

/**
 * The documents of each conversation, by its key: the ones the lawyer ticked, and the ones a task read from the file's folder
 * (2.22.4: follow-ups keep it). Kept in memory only, and shared (2.24): the case page, the draft's own window and the selected
 * words of that draft all see the same ticks.
 */
export interface Kaynaklar {
  secilen: readonly SeciliBelge[];
  tasinan: readonly SeciliBelge[];
}

export const BOS_KAYNAK: Kaynaklar = { secilen: [], tasinan: [] };
export const birlesik = (k: Kaynaklar): readonly SeciliBelge[] => (k.tasinan.length ? [...k.secilen, ...k.tasinan.filter((t) => !k.secilen.some((b) => b.id === t.id))] : k.secilen);

let harita: ReadonlyMap<string, Kaynaklar> = new Map();
const dinleyici = new Set<() => void>();
const yayin = (yeni: ReadonlyMap<string, Kaynaklar>) => {
  harita = yeni;
  for (const fn of dinleyici) fn();
};

export function kaynakDinle(fn: () => void): () => void {
  dinleyici.add(fn);
  return () => void dinleyici.delete(fn);
}
export const kaynakOku = (anahtar: string): Kaynaklar => harita.get(anahtar) ?? BOS_KAYNAK;
export function kaynakYaz(anahtar: string, f: (k: Kaynaklar) => Kaynaklar): void {
  yayin(new Map(harita).set(anahtar, f(kaynakOku(anahtar))));
}
/** Forgets the ticks of one conversation, or of all of them (signing out). */
export function kaynakUnut(anahtar?: string): void {
  if (anahtar === undefined) return harita.size ? yayin(new Map()) : undefined;
  if (!harita.has(anahtar)) return;
  const yeni = new Map(harita);
  yeni.delete(anahtar);
  yayin(yeni);
}
