/** The one Turkish order for names and titles: Ç, Ğ, İ, Ö, Ş, Ü in their own places, case ignored, numbers by value. */

const TR = new Intl.Collator("tr", { sensitivity: "base", numeric: true });

/** Compare two names or titles in Turkish dictionary order. */
export const trKarsilastir = (a: string, b: string): number => TR.compare(a, b);

/** A copy of the list in Turkish order of the text `anahtar` picks from each item. */
export function trSirala<T>(liste: readonly T[], anahtar: (x: T) => string): T[] {
  return [...liste].sort((a, b) => TR.compare(anahtar(a), anahtar(b)));
}
