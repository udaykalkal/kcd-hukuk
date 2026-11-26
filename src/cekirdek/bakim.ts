/**
 * Is the office in maintenance (writes closed)? What the page last learned from the relay: every table read carries the
 * mark, a refused write says it, and the yönetici's own switch sets it. The page asks nothing of its own.
 */
let acik = false;
const dinleyenler = new Set<() => void>();

export const bakimOku = (): boolean => acik;
export function bakimYaz(d: boolean): void {
  if (d === acik) return;
  acik = d;
  dinleyenler.forEach((f) => f());
}
export function bakimDinle(f: () => void): () => void {
  dinleyenler.add(f);
  return () => void dinleyenler.delete(f);
}
