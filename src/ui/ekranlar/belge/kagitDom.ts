// The thin DOM side of the paper editor: the browser's selection as {paragraph, offset} and back, and the editor surface read back
// into paragraphs. Everything that decides what an edit does is in alan/belge (pure and tested); this file only translates.
import { htmlOku, type Konum, type Paragraf, type Secim } from "../../../alan/belge/sorgular";

/** Offset of a DOM position inside its paragraph block, counted in characters of text. */
export function konumOku(kok: HTMLElement, dugum: Node | null, ofset: number): Konum | null {
  if (!dugum || !kok.contains(dugum)) return null;
  const bloklar = kok.children;
  if (bloklar.length === 0) return null;
  if (dugum === kok) {
    const i = Math.min(ofset, bloklar.length - 1);
    return { p: i, o: ofset >= bloklar.length ? (bloklar[i]?.textContent ?? "").length : 0 };
  }
  let blok: Node | null = dugum;
  while (blok && blok.parentNode !== kok) blok = blok.parentNode;
  if (!blok) return null;
  const aralik = document.createRange();
  aralik.selectNodeContents(blok);
  aralik.setEnd(dugum, ofset);
  const p = Array.prototype.indexOf.call(bloklar, blok) as number;
  return p < 0 ? null : { p, o: aralik.toString().length };
}

/** The selection of the document when it is inside the editor surface. */
export function secimOku(kok: HTMLElement): Secim | null {
  const s = document.getSelection();
  if (!s || s.rangeCount === 0 || !s.anchorNode || !s.focusNode) return null;
  const a = konumOku(kok, s.anchorNode, s.anchorOffset);
  const b = konumOku(kok, s.focusNode, s.focusOffset);
  if (!a || !b) return null;
  return a.p > b.p || (a.p === b.p && a.o > b.o) ? { bas: b, son: a } : { bas: a, son: b };
}

function yerBul(blok: Element, o: number): [Node, number] {
  const gezgin = document.createTreeWalker(blok, NodeFilter.SHOW_TEXT);
  let kalan = o;
  let son: Text | null = null;
  for (let n = gezgin.nextNode(); n; n = gezgin.nextNode()) {
    son = n as Text;
    if (kalan <= son.data.length) return [son, kalan];
    kalan -= son.data.length;
  }
  return son ? [son, son.data.length] : [blok, 0];
}

/** A rectangle over the page, measured from the box the page lies in. */
export interface Kutu {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Where a stretch of one paragraph's words lies, line by line; empty where the browser does not measure. */
export function yerKutulari(kok: HTMLElement, cerceve: HTMLElement, yer: { p: number; bas: number; son: number }): Kutu[] {
  const blok = kok.children[yer.p];
  if (!blok) return [];
  const aralik = document.createRange();
  aralik.setStart(...yerBul(blok, yer.bas));
  aralik.setEnd(...yerBul(blok, yer.son));
  const c = cerceve.getBoundingClientRect();
  return Array.from(aralik.getClientRects?.() ?? [], (r) => ({ top: r.top - c.top, left: r.left - c.left, width: r.width, height: r.height }));
}

/** Puts the document's selection at a {paragraph, offset} range of the editor surface. */
export function secimYaz(kok: HTMLElement, s: Secim): void {
  const b1 = kok.children[s.bas.p];
  const b2 = kok.children[s.son.p];
  const secim = document.getSelection();
  if (!b1 || !b2 || !secim) return;
  const [n1, o1] = yerBul(b1, s.bas.o);
  const [n2, o2] = yerBul(b2, s.son.o);
  const aralik = document.createRange();
  aralik.setStart(n1, o1);
  aralik.setEnd(n2, o2);
  secim.removeAllRanges();
  secim.addRange(aralik);
}

const ayniMi = (a: readonly unknown[], b: readonly unknown[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
export const ayniParagraflar = ayniMi;

/**
 * The editor surface read back into paragraphs: the text and runs come from the DOM, every other field from the paragraph of the same
 * id. A paragraph whose text and runs did not change is returned as the very same object. `duzelt` is true when the browser made
 * a structure of its own (a block without id, an id twice) that should be drawn again.
 */
export function domdanOku(kok: HTMLElement, onceki: readonly Paragraf[], yeniId: () => string): { par: Paragraf[]; duzelt: boolean } {
  const eski = new Map(onceki.map((p) => [p.id, p]));
  const goruldu = new Set<string>();
  let duzelt = false;
  const okunan = htmlOku(kok.innerHTML, { editor: true });
  const par = okunan.map((o): Paragraf => {
    const e = o.id !== undefined && !goruldu.has(o.id) ? eski.get(o.id) : undefined;
    if (!e) {
      duzelt = true;
      const { id: _id, rol: _rol, parcalar, ...kalan } = o;
      void _id;
      void _rol;
      return { ...kalan, id: yeniId(), rol: "govde", ...(parcalar ? { parcalar } : {}) };
    }
    goruldu.add(e.id);
    if (e.metin === o.metin && JSON.stringify(e.parcalar) === JSON.stringify(o.parcalar)) return e;
    const { parcalar: _eski, ...kalan } = e;
    void _eski;
    return { ...kalan, metin: o.metin, ...(o.parcalar ? { parcalar: o.parcalar } : {}) };
  });
  return { par, duzelt };
}

/** Gives each paragraph with words its number as data of the page (the style sheet draws it in the margin; it is never text). */
export function numaralariYaz(kok: HTMLElement): void {
  let no = 0;
  for (const blok of Array.from(kok.children)) {
    const var1 = (blok.textContent ?? "").replace(/[\s\u00a0]+/g, "") !== "";
    if (var1) no += 1;
    const yeni = var1 ? String(no) : null;
    if (blok.getAttribute("data-sno") !== yeni) {
      if (yeni === null) blok.removeAttribute("data-sno");
      else blok.setAttribute("data-sno", yeni);
    }
  }
}
