/**
 * What an older version of the program kept in the browser in plain text: local profiles with their passwords and API
 * keys, one model key, and the case-law service's address and key. Behind the office relay nobody types any of these
 * into the page (sign-in is Google's, keys live in the office's vault), so whatever is still there is removed.
 */
const KALINTILAR = ["kcd2:profiller", "kcd2:yz", "kcd2:ictihat"] as const;

/** Removes the leftovers; returns how many were found. A browser that refuses storage access loses nothing. */
export function eskiSirlariSil(depo: Pick<Storage, "getItem" | "removeItem"> | null): number {
  if (!depo) return 0;
  let silinen = 0;
  for (const ad of KALINTILAR) {
    try {
      if (depo.getItem(ad) !== null) {
        depo.removeItem(ad);
        silinen += 1;
      }
    } catch {
      /* storage closed: nothing to remove, nothing to report */
    }
  }
  return silinen;
}
