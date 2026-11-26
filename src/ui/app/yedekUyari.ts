/** The one line the page shows when today's backup could not be taken. Cleared when a later backup works. */
let metin = "";
const dinleyenler = new Set<() => void>();

export const yedekUyarisiOku = (): string => metin;
export function yedekUyarisiYaz(m: string): void {
  if (m === metin) return;
  metin = m;
  dinleyenler.forEach((f) => f());
}
export function yedekUyarisiDinle(f: () => void): () => void {
  dinleyenler.add(f);
  return () => void dinleyenler.delete(f);
}
