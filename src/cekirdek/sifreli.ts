/**
 * Client text kept on this computer is kept encrypted (security audit M-03): AES-GCM with a key that cannot be read back out of
 * the browser (non-extractable CryptoKey, kept in IndexedDB, one per person per device). A copy of the browser's storage folder
 * then holds only unreadable text. When the browser cannot do this (old browser, private window) NOTHING is kept: there is no
 * fall-back to plain text. Same-session malware and a browser extension are not defended against; a copied profile folder is.
 */
const ONEK = "kcd2e1:";

/** Where the keys live. One key per name; `al` makes it the first time. A store that cannot work answers null. */
export interface AnahtarDeposu {
  al(ad: string): Promise<CryptoKey | null>;
  /** Forgets the key of one name (its ciphertexts become unreadable). */
  sil(ad: string): Promise<void>;
  hepsiniSil(): Promise<void>;
}

const subtle = (): SubtleCrypto | null => (typeof crypto !== "undefined" && crypto.subtle ? crypto.subtle : null);

const yeniAnahtar = (): Promise<CryptoKey> | null => subtle()?.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]) ?? null; // katman: baslik-degil

/** In memory only (tests, and a page without IndexedDB that still has Web Crypto is NOT given this: see `varsayilan`). */
export function bellekAnahtarDeposu(): AnahtarDeposu {
  const harita = new Map<string, CryptoKey>();
  return {
    async al(ad) {
      const var_ = harita.get(ad);
      if (var_) return var_;
      const yeni = await yeniAnahtar();
      if (!yeni) return null;
      harita.set(ad, yeni);
      return yeni;
    },
    async sil(ad) {
      harita.delete(ad);
    },
    async hepsiniSil() {
      harita.clear();
    },
  };
}

const VT_AD = "kcd2-anahtar";
const KUME = "k";

function vtAc(): Promise<IDBDatabase | null> {
  return new Promise((coz) => {
    try {
      if (typeof indexedDB === "undefined") return coz(null);
      const istek = indexedDB.open(VT_AD, 1);
      istek.onupgradeneeded = () => istek.result.createObjectStore(KUME);
      istek.onsuccess = () => coz(istek.result);
      istek.onerror = () => coz(null);
      istek.onblocked = () => coz(null);
    } catch {
      coz(null);
    }
  });
}

function vtIs<T>(vt: IDBDatabase, kip: IDBTransactionMode, is: (k: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return new Promise((coz) => {
    try {
      const t = vt.transaction(KUME, kip);
      const r = is(t.objectStore(KUME));
      t.oncomplete = () => coz(r.result ?? null);
      t.onerror = () => coz(null);
      t.onabort = () => coz(null);
    } catch {
      coz(null);
    }
  });
}

/** The browser's IndexedDB: the key object is stored as it is (a structured clone keeps it non-extractable). */
export function indexedDbAnahtarDeposu(): AnahtarDeposu {
  let acik: Promise<IDBDatabase | null> | null = null;
  const vt = () => (acik ??= vtAc());
  return {
    async al(ad) {
      const db = await vt();
      if (!db || !subtle()) return null;
      const var_ = await vtIs<CryptoKey>(db, "readonly", (k) => k.get(ad));
      if (var_) return var_;
      const yeni = await yeniAnahtar();
      if (!yeni) return null;
      // a second tab may have made one in the meantime: the first one written wins
      await vtIs(db, "readwrite", (k) => k.add(yeni, ad)).catch(() => null);
      return (await vtIs<CryptoKey>(db, "readonly", (k) => k.get(ad))) ?? null;
    },
    async sil(ad) {
      const db = await vt();
      if (db) await vtIs(db, "readwrite", (k) => k.delete(ad));
    },
    async hepsiniSil() {
      const db = await vt();
      if (db) await vtIs(db, "readwrite", (k) => k.clear());
    },
  };
}

/** The store the page uses; tests put their own with `anahtarDeposuKoy`. No IndexedDB or no Web Crypto: no store, nothing is kept. */
let aktif: AnahtarDeposu | null | undefined;
const varsayilan = (): AnahtarDeposu | null => (typeof indexedDB === "undefined" || !subtle() ? null : indexedDbAnahtarDeposu());
export function anahtarDeposuKoy(d: AnahtarDeposu | null | undefined): void {
  aktif = d;
}
export const anahtarDeposu = (): AnahtarDeposu | null => (aktif === undefined ? (aktif = varsayilan()) : aktif);

/** In pieces: handing a long text to one call as arguments overflows the browser's stack, and nothing would then be kept. */
const PARCA = 0x8000;
const b64 = (b: Uint8Array): string => {
  let s = "";
  for (let i = 0; i < b.length; i += PARCA) s += String.fromCharCode(...b.subarray(i, i + PARCA));
  return btoa(s);
};
const ters = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const kodla = (s: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(s) as Uint8Array<ArrayBuffer>;

/** True when the stored text is one of ours (encrypted), false for anything else (plain text of an older version). */
export const sifreliMi = (ham: string | null): boolean => typeof ham === "string" && ham.startsWith(ONEK);

/** The encrypted form of `metin` under the key of `ad`, or null when this browser cannot (nothing may then be kept). */
export async function sifrele(ad: string, metin: string): Promise<string | null> {
  try {
    const anahtar = await anahtarDeposu()?.al(ad);
    const s = subtle();
    if (!anahtar || !s) return null;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const kapali = new Uint8Array(await s.encrypt({ name: "AES-GCM", iv, additionalData: kodla(ad) }, anahtar, kodla(metin))); // katman: baslik-degil
    const hepsi = new Uint8Array(iv.length + kapali.length);
    hepsi.set(iv);
    hepsi.set(kapali, iv.length);
    return ONEK + b64(hepsi);
  } catch {
    return null;
  }
}

/** The text back, or null (wrong key, damaged or tampered text, no store). Never throws. */
export async function coz(ad: string, ham: string): Promise<string | null> {
  try {
    if (!sifreliMi(ham)) return null;
    const anahtar = await anahtarDeposu()?.al(ad);
    const s = subtle();
    if (!anahtar || !s) return null;
    const hepsi = ters(ham.slice(ONEK.length));
    const acik = await s.decrypt({ name: "AES-GCM", iv: hepsi.slice(0, 12), additionalData: kodla(ad) }, anahtar, hepsi.slice(12)); // katman: baslik-degil
    return new TextDecoder().decode(acik);
  } catch {
    return null;
  }
}
