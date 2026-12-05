import type { Taslak } from "../../../alan/belge/sorgular";
import { anahtarDeposu, coz, sifrele, sifreliMi } from "../../../cekirdek/sifreli";
import { yasliMi } from "../../../oturum/cihazMetni";
import type { DogrulanacakKaydi } from "./dogrulanacak";

/**
 * Unsaved drafts belong to the PERSON, not to the page (owner, 26.11.2026). On Çıkış or when another person takes the
 * keyboard they are written to this device under the person's own key (like the Agent instructions); the same person
 * signing in again on this device gets them back. This file only keeps them on the device: nothing here is sent anywhere.
 * Since 2.29 (owner, 05.12.2026) a draft that belongs to a case is ALSO kept in the office database (`taslakEsitle`);
 * drafts without a case stay on the device. No Drive file is touched, ever. Pure functions over any Storage.
 *
 * At rest the drafts are ENCRYPTED (audit M-03): AES-GCM, a non-extractable key per person per device kept in IndexedDB
 * (`cekirdek/sifreli`). A browser that cannot encrypt keeps nothing; an older plain entry is read once and written back
 * encrypted, or dropped when it cannot be.
 *
 * Rules: older than 30 days (the rule of `cihazMetni`) is dropped on load; at most 25 per person, the oldest dropped;
 * only the last 5 versions of a draft are kept; every open draft is kept, also one saved to Drive and unchanged (the store does
 * not track "unchanged", and skipping a draft could lose text; the limits above bound the size).
 */
export const SAKLAMA_ENFAZLA = 25;
export const SAKLAMA_SURUM = 5;

export interface TaslakKaydi {
  taslak: Taslak;
  /** When the draft was opened on this device (milliseconds). */
  acildi: number;
  /** What the program's checker said about this draft; it stays beside the paper, never inside it. */
  kontrol?: DogrulanacakKaydi;
  /** A draft of a case: its copy in the office database (2.29, `taslakEsitle`). */
  uzak?: UzakIz;
}

/** Where a draft stands in the office database. */
export interface UzakIz {
  /** The record's name there; the local id (`b3`) repeats on every computer. */
  kimlik: string;
  /** The version there this computer last agreed with; 0 before the first save was answered. */
  surum: number;
  /** The fingerprint of what was agreed; another one means the draft changed here since. */
  iz: string;
  /** The fingerprint of a save that was sent and not yet answered: a lost answer is then not taken for another computer's work. */
  deneme?: string;
}

const uzakGecerli = (u: unknown): u is UzakIz => nesneMi(u) && typeof u.kimlik === "string" && /^t[0-9a-f]{32}$/.test(u.kimlik) && typeof u.surum === "number" && Number.isInteger(u.surum) && u.surum >= 0 && typeof u.iz === "string" && (u.deneme === undefined || typeof u.deneme === "string");

export const taslakAnahtar = (kisi: string) => `kcd2:taslaklar:${kisi.trim().toLowerCase()}`;

const nesneMi = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

const HIZALAR = ["sol", "orta", "sag", "iki"];
const LISTELER = ["madde", "numara"];
/** A paragraph's format fields are a closed set of words: anything else is a tampered draft (audit L-03). */
const paragrafGecerli = (p: unknown): boolean =>
  nesneMi(p) &&
  typeof p.metin === "string" &&
  typeof p.id === "string" &&
  (p.hiza === undefined || (typeof p.hiza === "string" && HIZALAR.includes(p.hiza))) &&
  (p.girinti === undefined || p.girinti === 0 || p.girinti === 1 || p.girinti === 2 || p.girinti === 3) &&
  (p.liste === undefined || (typeof p.liste === "string" && LISTELER.includes(p.liste))) &&
  (p.rol === undefined || typeof p.rol === "string");

export function gecerliMi(x: unknown): x is TaslakKaydi {
  if (!nesneMi(x) || !nesneMi(x.taslak) || typeof x.acildi !== "number" || !Number.isFinite(x.acildi)) return false;
  const t = x.taslak;
  return typeof t.id === "string" && typeof t.ad === "string" && typeof t.dosyaNo === "string" && Array.isArray(t.paragraflar) && t.paragraflar.every(paragrafGecerli) && Array.isArray(t.surumler);
}

const SEVIYELER = ["hata", "uyari", "bilgi"];
/** The checker's record as it was written; anything else is left out (the draft itself is kept). */
export const kontrolGecerli = (k: unknown): k is DogrulanacakKaydi =>
  nesneMi(k) &&
  Array.isArray(k.notlar) &&
  k.notlar.every((n) => typeof n === "string") &&
  Array.isArray(k.bulgular) &&
  k.bulgular.every((b) => nesneMi(b) && typeof b.paragraf === "number" && SEVIYELER.includes(b.seviye as string) && typeof b.tur === "string" && typeof b.metin === "string" && typeof b.aciklama === "string" && (b.paragrafId === null || typeof b.paragrafId === "string"));

/** The name of the person's key in the key store. */
const anahtarAdi = (kisi: string) => `taslak:${kisi.trim().toLowerCase()}`;

function paketle(kayitlar: readonly TaslakKaydi[]): string {
  return JSON.stringify({ v: 1, kayitlar: kayitlar.map((k) => ({ acildi: k.acildi, ...(k.kontrol ? { kontrol: k.kontrol } : {}), ...(k.uzak ? { uzak: k.uzak } : {}), taslak: { ...k.taslak, surumler: k.taslak.surumler.slice(0, SAKLAMA_SURUM) } })) });
}

function ayikla(ham: unknown, simdi: Date): { kayitlar: TaslakKaydi[]; atilan: number } {
  if (!nesneMi(ham) || !Array.isArray(ham.kayitlar)) return { kayitlar: [], atilan: 0 };
  const iyi = ham.kayitlar.filter(gecerliMi);
  const taze = iyi.filter((k) => !yasliMi(k.acildi, simdi)).slice(0, SAKLAMA_ENFAZLA).map(({ kontrol, uzak, ...k }) => ({ ...k, ...(kontrolGecerli(kontrol) ? { kontrol } : {}), ...(uzakGecerli(uzak) ? { uzak } : {}) }));
  return { kayitlar: taze, atilan: ham.kayitlar.length - taze.length };
}

/**
 * The person's drafts of this device: old ones dropped, bad entries skipped, never throws. An encrypted entry is opened with the
 * person's key; a plain one (written before the encryption) is read once and written back encrypted, or removed when this
 * browser cannot encrypt: plain client text is not left on the device.
 */
export async function taslakOku(depo: Pick<Storage, "getItem" | "setItem" | "removeItem">, kisi: string, simdi: Date): Promise<{ kayitlar: TaslakKaydi[]; atilan: number }> {
  if (!kisi.trim()) return { kayitlar: [], atilan: 0 };
  try {
    const ham = depo.getItem(taslakAnahtar(kisi));
    if (ham === null) return { kayitlar: [], atilan: 0 };
    if (sifreliMi(ham)) {
      const acik = await coz(anahtarAdi(kisi), ham);
      return acik === null ? { kayitlar: [], atilan: 0 } : ayikla(JSON.parse(acik) as unknown, simdi);
    }
    // older plain entry
    let eski: { kayitlar: TaslakKaydi[]; atilan: number } = { kayitlar: [], atilan: 0 };
    try {
      eski = ayikla(JSON.parse(ham) as unknown, simdi);
    } catch {
      /* damaged: dropped below */
    }
    const yazildi = eski.kayitlar.length > 0 && (await taslakSakla(depo, kisi, eski.kayitlar, simdi)).ok;
    if (!yazildi) depo.removeItem(taslakAnahtar(kisi));
    return yazildi ? eski : { kayitlar: [], atilan: 0 };
  } catch {
    return { kayitlar: [], atilan: 0 };
  }
}

/** False in `ok` when the device refused (full, private window) or this browser cannot encrypt. `atilan` counts the drafts dropped by the cap of 25. */
export async function taslakSakla(depo: Pick<Storage, "setItem" | "removeItem">, kisi: string, kayitlar: readonly TaslakKaydi[], _simdi: Date): Promise<{ ok: boolean; atilan: number; neden?: "sifreleme" }> {
  if (!kisi.trim()) return { ok: false, atilan: 0 };
  const yeniler = [...kayitlar].sort((a, b) => b.acildi - a.acildi).slice(0, SAKLAMA_ENFAZLA);
  const atilan = kayitlar.length - yeniler.length;
  try {
    if (yeniler.length === 0) {
      depo.removeItem(taslakAnahtar(kisi));
      return { ok: true, atilan };
    }
    const kapali = await sifrele(anahtarAdi(kisi), paketle(yeniler));
    // no encryption, no copy: plain text is never the fall-back
    if (kapali === null) return { ok: false, atilan, neden: "sifreleme" };
    depo.setItem(taslakAnahtar(kisi), kapali);
    return { ok: true, atilan };
  } catch {
    return { ok: false, atilan };
  }
}

/** Removes ONLY this person's copies (and their key) on this device. False when the device refused. */
export async function taslakDepodanSil(depo: Pick<Storage, "removeItem">, kisi: string): Promise<boolean> {
  if (!kisi.trim()) return false;
  try {
    depo.removeItem(taslakAnahtar(kisi));
    await anahtarDeposu()?.sil(anahtarAdi(kisi));
    return true;
  } catch {
    return false;
  }
}
