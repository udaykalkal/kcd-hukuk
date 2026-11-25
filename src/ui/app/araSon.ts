import { sonaEkle } from "../../alan/ara/sorgular";

/** The records this person opened from the search, newest first, kept on this device only (like the rail's width). */
export const ARA_SON_ANAHTAR = "kcd2:ara:son";

export function araSonOku(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(ARA_SON_ANAHTAR) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function araSonYaz(id: string): void {
  try {
    localStorage.setItem(ARA_SON_ANAHTAR, JSON.stringify(sonaEkle(araSonOku(), id)));
  } catch {
    /* storage may be unavailable; the list then lasts only until the page closes */
  }
}
