import type { Yanit } from "../cekirdek/yanit";
import { hucreYaz, type Defter } from "../google/kopya";

/** The mark a peer change shows. It does not lock the cell. */
export function degistiCumlesi(kim: string, saat: string): string {
  return `${kim} ${saat}'te değiştirdi`;
}

/** KDV and STOPAJ are one write. One side alone writes nothing. The live file is refused. */
export function anlasmaYaz(
  defter: Defter,
  onceKdv: string,
  onceStopaj: string,
  komutId: string,
  kayit: string,
  kdv: string,
  stopaj: string,
): Yanit<string> {
  if (!kdv.trim() || !stopaj.trim()) return { durum: "reddedildi", kod: "zorunlu_alan" };
  const a = hucreYaz(defter, onceKdv, `${komutId}-k`, kayit, "kdv", kdv);
  if (a.durum !== "yazildi") return a;
  const b = hucreYaz(defter, onceStopaj, `${komutId}-s`, kayit, "stopaj", stopaj);
  if (b.durum !== "yazildi") {
    hucreYaz(defter, kdv, `${komutId}-geri`, kayit, "kdv", onceKdv);
    return b;
  }
  return b;
}

/** GELİR KISALTMASI names, in order, without empties or repeats. */
export function odeyenler(kisaltma: readonly string[]): string[] {
  const gorulen = new Set<string>();
  const liste: string[] = [];
  for (const ham of kisaltma) {
    const ad = ham.trim();
    if (!ad || gorulen.has(ad)) continue;
    gorulen.add(ad);
    liste.push(ad);
  }
  return liste;
}

export interface Kuyruk {
  durum: "kuyrukta";
  kayit: string;
  davetli?: string[];
}

/** Guests are queued only after the sheet read-back matched. No calendar call. */
export function davetliKuyruk(yazildi: boolean, kayit: string, davetli: readonly string[]): Kuyruk | { durum: "reddedildi" } {
  if (!yazildi || !kayit.trim()) return { durum: "reddedildi" };
  return { durum: "kuyrukta", kayit, davetli: [...davetli] };
}

/** Onar queues the same record again. It does not call Calendar. */
export function takvimOnar(yazildi: boolean, kayit: string): Kuyruk | { durum: "reddedildi" } {
  if (!yazildi || !kayit.trim()) return { durum: "reddedildi" };
  return { durum: "kuyrukta", kayit };
}

export interface DriveListe {
  goster: boolean;
  daha: boolean;
  gorunen: number;
  metin: string;
  sayac: number;
}

const SAYFA = 150;
const GUN = 180;

/**
 * A Drive listing uses the time Drive gave, not this computer's clock.
 * A copy counts one Sheets request. A failed folder says it was not listed.
 */
export function driveListe(girdi: { zaman: string; simdi: string; adet: number; hata: boolean; sayac: number }): DriveListe {
  const eski = gun(girdi.simdi) - gun(girdi.zaman) > GUN;
  const gorunen = Math.min(SAYFA, Math.max(0, girdi.adet));
  return {
    goster: !eski,
    daha: girdi.adet > SAYFA,
    gorunen: eski ? 0 : gorunen,
    metin: girdi.hata ? "listelenemedi" : "",
    sayac: girdi.sayac + 1,
  };
}

/** True when the stored day is more than 30 days behind the injected day. */
export function bellekDustu(son: string, bugunGun: string): boolean {
  if (!son.trim()) return false;
  return gun(bugunGun) - gun(son) > 30;
}

function gun(iso: string): number {
  const [y, a, g] = iso.split("-").map((p) => Number(p));
  if (!y || !a || !g) return 0;
  return y * 372 + a * 31 + g;
}
