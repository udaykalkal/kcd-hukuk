// Helpers for the tests of the paper editor (jsdom): a selection set by paragraph and offset, typing, and the native events the
// editor listens to. Only tests import this file.
import { act, fireEvent, screen } from "@testing-library/react";

export const kagit = (): HTMLElement => screen.getByLabelText("Belge metni");
export const bloklar = (): HTMLElement[] => Array.from(kagit().children) as HTMLElement[];

function yer(blok: Element, o: number): [Node, number] {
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

/** Selects from (paragraph, offset) to (paragraph, offset) and tells the page the selection changed. */
export function sec(p1: number, o1: number, p2 = p1, o2 = o1): void {
  const b = bloklar();
  const [n1, k1] = yer(b[p1] as Element, o1);
  const [n2, k2] = yer(b[p2] as Element, o2);
  const aralik = document.createRange();
  aralik.setStart(n1, k1);
  aralik.setEnd(n2, k2);
  const s = document.getSelection();
  s?.removeAllRanges();
  s?.addRange(aralik);
  act(() => {
    document.dispatchEvent(new Event("selectionchange"));
  });
}

/** The caret inside the paragraph that shows this text (at its end unless an offset is given). */
export function odakla(metin: string, o?: number): number {
  const i = bloklar().findIndex((b) => (b.textContent ?? "").includes(metin));
  if (i < 0) throw new Error(`paragraf yok: ${metin}`);
  sec(i, o ?? (bloklar()[i]?.textContent ?? "").length);
  return i;
}

/** The browser typed: the text of a paragraph is now this, and the page fires `input`. */
export function yaz(p: number, metin: string): void {
  const blok = bloklar()[p] as HTMLElement;
  blok.textContent = metin;
  fireEvent.input(kagit());
}

/** A native `beforeinput` of the given kind; true when the page did not cancel it (the browser would then act by itself). */
export function girdiOlayi(tur: string, veri?: string): boolean {
  const olay = new InputEvent("beforeinput", { inputType: tur, ...(veri === undefined ? {} : { data: veri }), bubbles: true, cancelable: true });
  let iptal = false;
  act(() => {
    iptal = !kagit().dispatchEvent(olay);
  });
  return !iptal;
}

export const metinler = (): string[] => bloklar().map((b) => b.textContent ?? "");
