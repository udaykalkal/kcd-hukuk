import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { Depo } from "../google/depo";

/** The device pointer to the connection file (docs/sozlesme/baglanti-dosyasi.md "Pointer"). Ids only: no office data, no PIN, no name. */
export interface Isaretci {
  id: string;
  /** `K-<uuid>`, made once on this copy's first connect. */
  kurulumNo: string;
  etkinAt: string;
}

export interface Profil {
  eposta: string;
  kisa: string;
}

const ISARETCI = "baglanti";
const PROFIL = "profil";

const gecerliIsaretci = (v: unknown): v is Isaretci => {
  const o = v as Partial<Isaretci> | null;
  return !!o && typeof o.id === "string" && o.id.length > 0 && typeof o.kurulumNo === "string" && typeof o.etkinAt === "string";
};

/** Browser storage may throw or hold nonsense: either way the answer is "no pointer", never a crash. */
export async function isaretciOku(depo: Depo): Promise<Sonuc<Isaretci | null>> {
  const s = await depo.oku(ISARETCI);
  if (!s.ok) return s;
  return tamam(gecerliIsaretci(s.deger) ? s.deger : null);
}

export async function profilOku(depo: Depo): Promise<Sonuc<Profil | null>> {
  const s = await depo.oku(PROFIL);
  if (!s.ok) return s;
  const o = s.deger as Partial<Profil> | null;
  return tamam(o && typeof o.eposta === "string" && typeof o.kisa === "string" ? { eposta: o.eposta, kisa: o.kisa } : null);
}

/** Only e-mail and short name are kept. The password is never stored on the device. */
export function profilYaz(depo: Depo, p: Profil): Promise<Sonuc<void>> {
  return depo.yaz(PROFIL, { eposta: p.eposta, kisa: p.kisa });
}

export function profilSil(depo: Depo): Promise<Sonuc<void>> {
  return depo.sil(PROFIL);
}

/** A pasted Drive link or a bare id → the id, or null. */
export function dosyaIdOku(girdi: string): string | null {
  const t = girdi.trim();
  const link = /\/d\/([A-Za-z0-9_-]{10,})/.exec(t) ?? /[?&]id=([A-Za-z0-9_-]{10,})/.exec(t);
  if (link) return link[1] ?? null;
  return /^[A-Za-z0-9_-]{10,}$/.test(t) ? t : null;
}

/**
 * "Bağlantı dosyasını seç": the only thing that changes the pointer. The copy's number stays when the file changes;
 * a changed id means the caller clears the store and reads again.
 */
export async function isaretciSec(depo: Depo, girdi: string, uuid: () => string, simdi: Date): Promise<Sonuc<{ isaretci: Isaretci; degisti: boolean }>> {
  const id = dosyaIdOku(girdi);
  if (!id) return red("baglanti_dosya_id", { rol: "bağlantı" });
  const eski = await isaretciOku(depo);
  if (!eski.ok) return eski;
  const isaretci: Isaretci = { id, kurulumNo: eski.deger?.kurulumNo ?? `K-${uuid()}`, etkinAt: simdi.toISOString() };
  const y = await depo.yaz(ISARETCI, isaretci);
  if (!y.ok) return y;
  return tamam({ isaretci, degisti: eski.deger !== null && eski.deger.id !== id });
}

export type AcilisDurumu = { durum: "ilk_kurulum" | "profil_sec" | "onceki_oturum" | "bos_kabuk"; uyari?: "depolama_yok" };

/**
 * What the page shows first. A throwing store is a first setup with a warning (every call may throw, MIMARI §8).
 * `oncekiOturum` = waiting items of earlier sessions held on this device (K-041): shown BEFORE anything connects.
 */
export function acilisDurumu(isaretci: Sonuc<Isaretci | null>, profil: Sonuc<Profil | null>, oncekiOturum: number): AcilisDurumu {
  if (!isaretci.ok) return { durum: "ilk_kurulum", uyari: "depolama_yok" };
  if (!isaretci.deger) return { durum: "ilk_kurulum" };
  if (!profil.ok || !profil.deger) return { durum: "profil_sec" };
  return { durum: oncekiOturum > 0 ? "onceki_oturum" : "bos_kabuk" };
}
