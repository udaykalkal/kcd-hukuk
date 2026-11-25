import { baslikNorm } from "../../cekirdek/metin";
import { YABANCI_SOZCUKLER, YABANCI_TARAFSIZ } from "../../sema/yabanci";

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

/** A foreign word: capitals and lower case by the plain (non-Turkish) rule, so "CHINAWAY" is "Chinaway", not "Chınaway". */
export function duzBas(w: string): string {
  const c = Array.from(w.replace(/İ/g, "I").replace(/ı/g, "i").toLowerCase());
  return (c[0] ?? "").toUpperCase() + c.slice(1).join("");
}

/** A letter Turkish does not have (q, w, x) marks a foreign word. */
export const yabanciHarfli = (w: string): boolean => /[qwxQWX]/.test(w);

const TURKCE_OZEL = /[çğıİöşüÇĞÖŞÜ]/u;
const harfler = (w: string): string => w.replace(/[^\p{L}]/gu, "");

/** A foreign word by itself: q, w or x in it, or it is in the foreign-word list (`sema/yabanci.ts`). A word holding a Turkish letter never is. */
export function yabanciSozcukMu(w: string): boolean {
  const h = harfler(w);
  if (h === "" || TURKCE_OZEL.test(h)) return false;
  return yabanciHarfli(h) || YABANCI_SOZCUKLER.has(h.toLowerCase());
}

/**
 * For each word of one name, whether it is lowered the plain (English) way: it is a foreign word by itself, or every other word of
 * the name (company kinds and joining words left out) is, so a name written wholly in a foreign language is not half Turkish
 * ("WILLIAM SMITH" is "William Smith", "IŞIK ISITMA" stays Turkish). A word holding a Turkish letter is always Turkish.
 */
export function yabanciIsaretle(sozler: readonly string[]): boolean[] {
  const kendi = sozler.map(yabanciSozcukMu);
  return sozler.map((w, i) => {
    if (kendi[i]) return true;
    if (TURKCE_OZEL.test(harfler(w))) return false;
    const digerleri = sozler.filter((x, j) => j !== i && harfler(x) !== "" && !YABANCI_TARAFSIZ.has(harfler(x).toLowerCase()));
    return digerleri.length > 0 && digerleri.every((x) => yabanciSozcukMu(x));
  });
}

const TURKCE_UNLU = /[aeıioöuüâîû]/;
/** A word with no vowel (CNC, KMB). */
export const unluSuz = (w: string): boolean => !TURKCE_UNLU.test(kucuk(w));

/** A word written all in capitals that stays in capitals: no vowel, or two or three letters that are not an ordinary short Turkish word. */
export function kisaBuyukKalir(w: string, siradan: (k: string) => boolean): boolean {
  if (!tamBuyuk(w)) return false;
  const harfler = Array.from(w.replace(/[^\p{L}]/gu, "")).length;
  if (harfler < 2) return false;
  if (unluSuz(w)) return true;
  return harfler <= 3 && !siradan(kucuk(w));
}

/** A word written in one case is capitalised; a word already written with mixed case is left as the person wrote it. */
export function sozcuk(w: string, yabanci = false): string {
  if (w.includes("-")) return w.split("-").map((p) => sozcuk(p, yabanci)).join("-");
  if (!(tamBuyuk(w) || tamKucuk(w))) return w;
  return yabanciHarfli(w) || yabanci ? duzBas(w) : basHarf(w);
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
