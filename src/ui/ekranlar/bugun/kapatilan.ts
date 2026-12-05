/**
 * The "Duruşma sonucunu gir" lines a person closed with Tamam. Kept on this computer for that person, so opening the page again
 * does not bring them back; the hearing itself still waits for its result in Takvim. A hearing given another day, hour or court
 * is a new line. The page and the side menu's number both read it here.
 */
const ANAHTAR = "kcd2:bugunKapatilan:";
/** The oldest go first: the list must not grow for ever. */
const AZAMI = 500;
/** What is kept while the page is open, when the computer keeps nothing. */
const bellek = new Map<string, string[]>();

export const satirKimligi = (x: { id: string; alt: string }): string => `${x.id} ${x.alt}`;

function liste(kim: string): string[] {
  try {
    const o = JSON.parse(localStorage.getItem(ANAHTAR + kim) ?? "[]") as unknown;
    return Array.isArray(o) ? o.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return bellek.get(kim) ?? [];
  }
}

export const kapatilanOku = (kim: string): ReadonlySet<string> => new Set(liste(kim));

export function kapatilanEkle(kim: string, kimlik: string): void {
  const yeni = [...liste(kim).filter((x) => x !== kimlik), kimlik].slice(-AZAMI);
  bellek.set(kim, yeni);
  try {
    localStorage.setItem(ANAHTAR + kim, JSON.stringify(yeni));
  } catch {
    /* the choice then lasts until the page is closed */
  }
}
