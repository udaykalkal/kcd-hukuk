// Undo and redo for the paper: a stack of snapshots of the paragraphs (the paragraph objects are never changed in place, so a
// snapshot is only a list of references). Typing is grouped: letters typed one after the other are one step.
import type { Secim } from "./bicim";

export interface Anlik<P> {
  par: readonly P[];
  secim: Secim | null;
}

export interface Gecmis<P> {
  geri: readonly Anlik<P>[];
  ileri: readonly Anlik<P>[];
  sonGrup: string;
  sonZaman: number;
}

export const GECMIS_SINIRI = 100;
/** Letters typed less than this many milliseconds apart are one undo step. */
export const YAZMA_ARASI = 900;

export function gecmisBos<P>(): Gecmis<P> {
  return { geri: [], ileri: [], sonGrup: "", sonZaman: 0 };
}

/**
 * Records that the paper is about to change from `onceki`. Typing ("yaz") joins the step before it when it came within
 * `YAZMA_ARASI`; any other change is a step of its own. A new change clears what could be redone.
 */
export function gecmiseEkle<P>(g: Gecmis<P>, onceki: Anlik<P>, grup: string, zaman: number): Gecmis<P> {
  if (grup === "yaz" && g.sonGrup === "yaz" && g.geri.length > 0 && zaman - g.sonZaman < YAZMA_ARASI) return { ...g, ileri: [], sonZaman: zaman };
  return { geri: [...g.geri, onceki].slice(-GECMIS_SINIRI), ileri: [], sonGrup: grup, sonZaman: zaman };
}

/** One step back: the snapshot to show and the history after it; the paper as it is now goes to the redo side. */
export function geriAl<P>(g: Gecmis<P>, simdiki: Anlik<P>): { g: Gecmis<P>; anlik: Anlik<P> } | null {
  const anlik = g.geri[g.geri.length - 1];
  if (!anlik) return null;
  return { g: { geri: g.geri.slice(0, -1), ileri: [...g.ileri, simdiki], sonGrup: "", sonZaman: 0 }, anlik };
}

export function yinele<P>(g: Gecmis<P>, simdiki: Anlik<P>): { g: Gecmis<P>; anlik: Anlik<P> } | null {
  const anlik = g.ileri[g.ileri.length - 1];
  if (!anlik) return null;
  return { g: { geri: [...g.geri, simdiki].slice(-GECMIS_SINIRI), ileri: g.ileri.slice(0, -1), sonGrup: "", sonZaman: 0 }, anlik };
}
