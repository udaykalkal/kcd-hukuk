import { baslikNorm } from "../../cekirdek/metin";

export const kucuk = (s: string): string => s.toLocaleLowerCase("tr");
export const buyuk = (s: string): string => s.toLocaleUpperCase("tr");

/** One space between words, nothing at the ends, no odd space characters. */
export const bosluk = (s: string): string => s.normalize("NFC").replace(/[\s ​]+/g, " ").trim();

export const tamBuyuk = (w: string): boolean => w === buyuk(w) && w !== kucuk(w);
export const tamKucuk = (w: string): boolean => w === kucuk(w) && w !== buyuk(w);

/** First letter capital, the rest lower: "İSTANBUL" → "İstanbul", "ISPARTA" → "Isparta". */
export function basHarf(w: string): string {
  const c = Array.from(w);
  return buyuk(c[0] ?? "") + kucuk(c.slice(1).join(""));
}

/** A word written in one case is capitalised; a word already written with mixed case is left as the person wrote it. */
export function sozcuk(w: string): string {
  if (w.includes("-")) return w.split("-").map(sozcuk).join("-");
  return tamBuyuk(w) || tamKucuk(w) ? basHarf(w) : w;
}

const KELIME = /[\p{L}\p{N}][\p{L}\p{N}'’.]*/gu;

/** Maps every word (letters, digits, inner apostrophes and dots) of `s`; the text between words is kept. */
export function kelimeler(s: string, f: (k: string, sira: number) => string): string {
  let i = 0;
  return s.replace(KELIME, (k) => f(k, i++));
}

/** The comparison key of a word: no case, no Turkish letters, no punctuation. */
export const anahtar = (w: string): string => baslikNorm(w).replace(/ /g, "");

/** The word without its trailing punctuation, and that punctuation. */
export function govde(w: string): { cekirdek: string; son: string } {
  const m = /^(.*?)([.,;:)]*)$/u.exec(w);
  return { cekirdek: m?.[1] ?? w, son: m?.[2] ?? "" };
}
