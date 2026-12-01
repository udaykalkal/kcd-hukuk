/** A rectangle in page coordinates (what `getBoundingClientRect` gives). */
export interface Dikdortgen {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Where the selection bubble goes, relative to its positioned parent. */
export interface BalonYeri {
  top: number;
  left: number;
  width: number;
}

const AZAMI_GENISLIK = 520;
const BOSLUK = 8;
const KENAR = 12;

/**
 * The bubble hangs just under the selected words and stays inside the paper: its left edge never goes before the paper's left
 * edge plus a margin, its right edge never goes past the paper's right edge minus a margin, and it is never wider than the paper
 * allows. Gives null when there is no layout (nothing measured): the style sheet's own width and place then apply.
 */
export function balonYeri(secim: Dikdortgen, sarma: Dikdortgen, kagit: Dikdortgen): BalonYeri | null {
  const kagitGenislik = kagit.right - kagit.left;
  if (kagitGenislik <= 0) return null;
  const width = Math.max(Math.min(AZAMI_GENISLIK, kagitGenislik - 2 * KENAR), 0);
  const enSol = kagit.left - sarma.left + KENAR;
  const enSag = kagit.right - sarma.left - KENAR - width;
  const left = Math.min(Math.max(secim.left - sarma.left, enSol), Math.max(enSag, enSol));
  return { top: Math.max(secim.bottom - sarma.top + BOSLUK, 0), left, width };
}
