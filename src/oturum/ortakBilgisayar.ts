/**
 * "Ortak bilgisayar" (audit M-03): a setting of THIS device, off by default. When it is on the program stores nothing that
 * lasts: no drafts, no waiting list on the device, and Çıkış wipes everything the page ever wrote (`kcd2:*`) and the keys.
 */
export const ORTAK_ANAHTAR = "kcd2:ortak";
/** Kept through a wipe: the flag itself and the device's name in the shared database. */
const KALIR = new Set([ORTAK_ANAHTAR, "kcd2:cihazId"]);

type Okur = Pick<Storage, "getItem">;

export function ortakMi(depo: Okur | null | undefined): boolean {
  try {
    return depo?.getItem(ORTAK_ANAHTAR) === "1";
  } catch {
    return false;
  }
}

export function ortakYaz(depo: Pick<Storage, "setItem" | "removeItem"> | null | undefined, acik: boolean): boolean {
  try {
    if (!depo) return false;
    if (acik) depo.setItem(ORTAK_ANAHTAR, "1");
    else depo.removeItem(ORTAK_ANAHTAR);
    return true;
  } catch {
    return false;
  }
}

function anahtarlar(depo: Pick<Storage, "key" | "length">): string[] {
  const t: string[] = [];
  for (let i = 0; i < depo.length; i++) {
    const k = depo.key(i);
    if (k?.startsWith("kcd2:")) t.push(k);
  }
  return t;
}

/** Wipes every `kcd2:*` item except the flag and the device name. Returns how many went. Never throws. */
export function cihazTemizle(depo: Pick<Storage, "key" | "length" | "removeItem"> | null | undefined): number {
  if (!depo) return 0;
  let n = 0;
  try {
    for (const k of anahtarlar(depo)) {
      if (KALIR.has(k)) continue;
      depo.removeItem(k);
      n++;
    }
  } catch {
    /* a closed store keeps what it has */
  }
  return n;
}

/** Items of the page that are client text and are not drafts (the person's recent searches). They go at every Çıkış. */
const CIKISTA_GIDEN = ["kcd2:ara:son"];

/** What Çıkış clears on a device that is NOT shared: the recent searches. Drafts stay (encrypted), by the owner's rule. */
export function cikisTemizligi(depo: Pick<Storage, "key" | "length" | "removeItem"> | null | undefined): number {
  if (!depo) return 0;
  let n = 0;
  try {
    for (const k of anahtarlar(depo)) {
      if (CIKISTA_GIDEN.some((o) => k === o || k.startsWith(`${o}:`))) {
        depo.removeItem(k);
        n++;
      }
    }
  } catch {
    /* a closed store keeps what it has */
  }
  return n;
}
