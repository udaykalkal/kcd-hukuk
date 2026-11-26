/**
 * The instructions a person gave the Agent in the draft editor, newest first, at most ten. Kept per person on this
 * device (like the favourite models); nothing is sent anywhere and no sheet is written. Pure functions over a list,
 * plus a small store over any Storage.
 */
export const AGENT_TALIMAT_SAYISI = 10;

/** The instruction goes to the front; an older copy of the same words is dropped; only the newest ten stay. */
export function talimatEkle(liste: readonly string[], yeni: string): string[] {
  const t = yeni.trim();
  if (!t) return [...liste];
  return [t, ...liste.filter((x) => x !== t)].slice(0, AGENT_TALIMAT_SAYISI);
}

const yol = (kisi: string) => `kcd2:agentTalimat:${kisi.trim().toLowerCase()}`;

export function talimatlariOku(depo: Pick<Storage, "getItem">, kisi: string): string[] {
  if (!kisi.trim()) return [];
  try {
    const ham: unknown = JSON.parse(depo.getItem(yol(kisi)) ?? "null");
    return Array.isArray(ham) ? ham.filter((x): x is string => typeof x === "string" && x.trim() !== "").slice(0, AGENT_TALIMAT_SAYISI) : [];
  } catch {
    return [];
  }
}

/** False when the device refused to keep it (private window, full): the list then lasts until the page closes. */
export function talimatlariYaz(depo: Pick<Storage, "setItem">, kisi: string, liste: readonly string[]): boolean {
  if (!kisi.trim()) return false;
  try {
    depo.setItem(yol(kisi), JSON.stringify(liste.slice(0, AGENT_TALIMAT_SAYISI)));
    return true;
  } catch {
    return false;
  }
}
