import { anahtarDeposu, coz, sifrele, sifreliMi } from "../../../cekirdek/sifreli";
import { yasliMi } from "../../../oturum/cihazMetni";
import type { Mesaj } from "../belge/sohbetDurum";

/**
 * Conversations of the Asistan kept on this device for the person (18-A-08), the way drafts are (`taslakKalici`): encrypted
 * with a key of this device that cannot be exported, 30 days, at most 20 conversations of 30 messages, the shape of every entry
 * checked on load. Nothing is sent anywhere. A browser that cannot encrypt keeps nothing: plain client text is never the fall-back.
 * `anahtar` is the file's kayıt no, or "" for the conversation of the Asistan page.
 */
export const SOHBET_ENFAZLA = 20;
export const SOHBET_MESAJ = 30;

export interface SohbetKaydi {
  anahtar: string;
  /** The time of the last message (milliseconds). */
  guncel: number;
  mesajlar: readonly Mesaj[];
  /** The name the person gave it (2.22.2). */
  ad?: string;
  /** Office material was sent in it: web search stays off, also after a reload. */
  dosyaBagli?: boolean;
}

export const sohbetAnahtar = (kisi: string) => `kcd2:sohbetler:${kisi.trim().toLowerCase()}`;
const anahtarAdi = (kisi: string) => `sohbet:${kisi.trim().toLowerCase()}`;
const nesneMi = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const metinler = (x: unknown): x is string[] => Array.isArray(x) && x.every((s) => typeof s === "string");

function ekGecerli(e: unknown): boolean {
  if (e === undefined) return true;
  if (!nesneMi(e) || !metinler(e.okunan) || typeof e.acilabilir !== "boolean" || typeof e.baslik !== "string") return false;
  if (e.kesik !== undefined && !metinler(e.kesik)) return false;
  if (e.sigmayan !== undefined && !metinler(e.sigmayan)) return false;
  if (e.okunamayan !== undefined && !metinler(e.okunamayan)) return false;
  if (e.kaynaklar !== undefined && !(Array.isArray(e.kaynaklar) && e.kaynaklar.every((k) => nesneMi(k) && typeof k.etiket === "string" && typeof k.ad === "string" && (k.takma === undefined || typeof k.takma === "string") && k.metin === undefined))) return false;
  if (e.kontrol !== undefined && !(nesneMi(e.kontrol) && typeof e.kontrol.temizMetin === "string" && Array.isArray(e.kontrol.bulgular) && metinler(e.kontrol.kontrolNotlari))) return false;
  return true;
}

function mesajGecerli(m: unknown): m is Mesaj {
  return nesneMi(m) && (m.kim === "ben" || m.kim === "model") && typeof m.metin === "string" && typeof m.at === "number" && Number.isFinite(m.at) && ekGecerli(m.ek);
}

/** What a live draft refers to cannot outlive the page: the target and the before / after of an answer are not kept. */
function saklanacak(m: Mesaj): Mesaj {
  if (!m.ek) return m;
  const { hedef: _h, karsilastirma: _k, kaynaklar, ...ek } = m.ek;
  // the marks keep their names; the text that was read is never written to the device
  return { ...m, ek: kaynaklar ? { ...ek, kaynaklar: kaynaklar.map(({ metin: _m, ...k }) => k) } : ek };
}

function paketle(kayitlar: readonly SohbetKaydi[]): string {
  return JSON.stringify({ v: 1, kayitlar: kayitlar.map((k) => ({ anahtar: k.anahtar, guncel: k.guncel, ...(k.ad ? { ad: k.ad.slice(0, 80) } : {}), ...(k.dosyaBagli ? { dosyaBagli: true } : {}), mesajlar: k.mesajlar.slice(-SOHBET_MESAJ).map(saklanacak) })) });
}

function ayikla(ham: unknown, simdi: Date): SohbetKaydi[] {
  if (!nesneMi(ham) || !Array.isArray(ham.kayitlar)) return [];
  const iyi = ham.kayitlar.filter((k): k is SohbetKaydi => nesneMi(k) && typeof k.anahtar === "string" && typeof k.guncel === "number" && Number.isFinite(k.guncel) && Array.isArray(k.mesajlar) && k.mesajlar.length > 0 && k.mesajlar.every(mesajGecerli) && (k.ad === undefined || typeof k.ad === "string") && (k.dosyaBagli === undefined || typeof k.dosyaBagli === "boolean"));
  return iyi.filter((k) => !yasliMi(k.guncel, simdi)).sort((a, b) => b.guncel - a.guncel).slice(0, SOHBET_ENFAZLA);
}

/** The person's conversations of this device: old ones dropped, a tampered entry dropped on its own, never throws. */
export async function sohbetOku(depo: Pick<Storage, "getItem" | "removeItem">, kisi: string, simdi: Date): Promise<SohbetKaydi[]> {
  if (!kisi.trim()) return [];
  try {
    const ham = depo.getItem(sohbetAnahtar(kisi));
    if (ham === null) return [];
    if (!sifreliMi(ham)) { depo.removeItem(sohbetAnahtar(kisi)); return []; }
    const acik = await coz(anahtarAdi(kisi), ham);
    return acik === null ? [] : ayikla(JSON.parse(acik) as unknown, simdi);
  } catch {
    return [];
  }
}

/** False when the device refused or this browser cannot encrypt. An empty list removes the entry. */
export async function sohbetSakla(depo: Pick<Storage, "setItem" | "removeItem">, kisi: string, kayitlar: readonly SohbetKaydi[]): Promise<boolean> {
  if (!kisi.trim()) return false;
  try {
    const yeniler = [...kayitlar].filter((k) => k.mesajlar.length > 0).sort((a, b) => b.guncel - a.guncel).slice(0, SOHBET_ENFAZLA);
    if (yeniler.length === 0) { depo.removeItem(sohbetAnahtar(kisi)); return true; }
    const kapali = await sifrele(anahtarAdi(kisi), paketle(yeniler));
    if (kapali === null) return false;
    depo.setItem(sohbetAnahtar(kisi), kapali);
    return true;
  } catch {
    return false;
  }
}

/** Removes only this person's conversations (and their key) from this device. */
export async function sohbetDepodanSil(depo: Pick<Storage, "removeItem">, kisi: string): Promise<boolean> {
  if (!kisi.trim()) return false;
  try {
    depo.removeItem(sohbetAnahtar(kisi));
    await anahtarDeposu()?.sil(anahtarAdi(kisi));
    return true;
  } catch {
    return false;
  }
}
