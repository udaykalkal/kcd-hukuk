import type { Taslak } from "../../../alan/belge/sorgular";
import { yasliMi } from "../../../oturum/cihazMetni";

/**
 * Unsaved drafts belong to the PERSON, not to the page (owner, 26.11.2026). On Çıkış or when another person takes the
 * keyboard they are written to this device under the person's own key (like the Agent instructions); the same person
 * signing in again on this device gets them back. Client text stays on the device: nothing here is sent anywhere and no
 * sheet or Drive file is touched, ever. Pure functions over any Storage.
 *
 * Rules: older than 30 days (the rule of `cihazMetni`) is dropped on load; at most 25 per person, the oldest dropped;
 * only the last 5 versions of a draft are kept; a draft saved to Drive and unchanged is not copied (Drive holds it).
 */
export const SAKLAMA_ENFAZLA = 25;
export const SAKLAMA_SURUM = 5;

export interface TaslakKaydi {
  taslak: Taslak;
  /** When the draft was opened on this device (milliseconds). */
  acildi: number;
}

export const taslakAnahtar = (kisi: string) => `kcd2:taslaklar:${kisi.trim().toLowerCase()}`;

const nesneMi = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function gecerliMi(x: unknown): x is TaslakKaydi {
  if (!nesneMi(x) || !nesneMi(x.taslak) || typeof x.acildi !== "number" || !Number.isFinite(x.acildi)) return false;
  const t = x.taslak;
  return typeof t.id === "string" && typeof t.ad === "string" && typeof t.dosyaNo === "string" && Array.isArray(t.paragraflar) && t.paragraflar.every((p) => nesneMi(p) && typeof p.metin === "string" && typeof p.id === "string") && Array.isArray(t.surumler);
}

/** The person's drafts of this device: old ones dropped, bad entries skipped, never throws. */
export function taslakOku(depo: Pick<Storage, "getItem">, kisi: string, simdi: Date): { kayitlar: TaslakKaydi[]; atilan: number } {
  if (!kisi.trim()) return { kayitlar: [], atilan: 0 };
  try {
    const ham: unknown = JSON.parse(depo.getItem(taslakAnahtar(kisi)) ?? "null");
    if (!nesneMi(ham) || !Array.isArray(ham.kayitlar)) return { kayitlar: [], atilan: 0 };
    const iyi = ham.kayitlar.filter(gecerliMi);
    const taze = iyi.filter((k) => !yasliMi(k.acildi, simdi)).slice(0, SAKLAMA_ENFAZLA);
    return { kayitlar: taze, atilan: ham.kayitlar.length - taze.length };
  } catch {
    return { kayitlar: [], atilan: 0 };
  }
}

/** False in `ok` when the device refused (full, private window). `atilan` counts the drafts dropped by the cap of 25. */
export function taslakSakla(depo: Pick<Storage, "setItem" | "removeItem">, kisi: string, kayitlar: readonly TaslakKaydi[], _simdi: Date): { ok: boolean; atilan: number } {
  if (!kisi.trim()) return { ok: false, atilan: 0 };
  const yeniler = [...kayitlar].sort((a, b) => b.acildi - a.acildi).slice(0, SAKLAMA_ENFAZLA);
  const atilan = kayitlar.length - yeniler.length;
  try {
    if (yeniler.length === 0) depo.removeItem(taslakAnahtar(kisi));
    else depo.setItem(taslakAnahtar(kisi), JSON.stringify({ v: 1, kayitlar: yeniler.map((k) => ({ acildi: k.acildi, taslak: { ...k.taslak, surumler: k.taslak.surumler.slice(0, SAKLAMA_SURUM) } })) }));
    return { ok: true, atilan };
  } catch {
    return { ok: false, atilan };
  }
}

/** Removes ONLY this person's copies on this device. False when the device refused. */
export function taslakDepodanSil(depo: Pick<Storage, "removeItem">, kisi: string): boolean {
  if (!kisi.trim()) return false;
  try {
    depo.removeItem(taslakAnahtar(kisi));
    return true;
  } catch {
    return false;
  }
}
