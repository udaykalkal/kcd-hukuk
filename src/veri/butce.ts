import type { Sonuc } from "../cekirdek/yanit";
import { red } from "../cekirdek/yanit";
import type { SheetsPlug } from "../google/sheets";

/**
 * The request budget (docs/MIMARI.md §10, docs/spec/oturum.md §3.6 "quota"). About 60 Sheets requests a minute are shared
 * by every device. Each device gets 48 divided by the devices that are active, so the office never meets Google's limit by
 * itself. Saves go first, then the user's own refresh, then background reads.
 */
export const DAKIKA_LIMITI = 60;
export const TOPLAM_PAY = 48;
const PENCERE_MS = 60_000;

export type Oncelik = "kayit" | "yenile" | "arka";

/** Saves may use the whole share; a refresh stops at three quarters; background reads at half, so a save never starves. */
const SINIR: Record<Oncelik, number> = { kayit: 1, yenile: 0.75, arka: 0.5 };
const SIRA: Record<Oncelik, number> = { kayit: 0, yenile: 1, arka: 2 };

/** This device's requests per minute when `aktif` devices are working (at least one request). */
export function kotaPayi(aktif: number): number {
  return Math.max(1, Math.floor(TOPLAM_PAY / Math.max(1, Math.floor(aktif))));
}

/** Stable order of waiting requests: saves, then refreshes, then background reads; first come first served inside a kind. */
export function istekSirasi<T extends { oncelik: Oncelik }>(kuyruk: readonly T[]): T[] {
  return kuyruk.map((x, i) => ({ x, i })).sort((a, b) => SIRA[a.x.oncelik] - SIRA[b.x.oncelik] || a.i - b.i).map((e) => e.x);
}

/**
 * Seconds to wait before trying again. Google's own "try again in N seconds" wins; otherwise 2, 4, 8, 16, 32, then 60.
 * Deterministic on purpose: the waiting list shows the same number the retry uses.
 */
export function beklemeSuresi(deneme: number, googleSn?: number): number {
  if (googleSn !== undefined && Number.isFinite(googleSn) && googleSn > 0) return Math.ceil(googleSn);
  return Math.min(60, 2 ** Math.max(1, Math.floor(deneme)));
}

export type ButceKarari = { izin: true } | { izin: false; sn: number };

export interface Butce {
  /** Asks to make one request now. Counts it when allowed. */
  dene(oncelik: Oncelik, simdi: number): ButceKarari;
  /** Requests this device made in the last minute. */
  kullanilan(simdi: number): number;
}

/** A sliding one-minute count of this device's requests against its share. Time is passed in, never read. */
export function butceKur(aktifCihaz: () => number): Butce {
  let kayitlar: number[] = [];
  const temizle = (simdi: number) => {
    kayitlar = kayitlar.filter((t) => simdi - t < PENCERE_MS);
  };
  return {
    kullanilan(simdi) {
      temizle(simdi);
      return kayitlar.length;
    },
    dene(oncelik, simdi) {
      temizle(simdi);
      const pay = kotaPayi(aktifCihaz());
      const sinir = Math.max(1, Math.floor(pay * SINIR[oncelik]));
      if (kayitlar.length < sinir) {
        kayitlar.push(simdi);
        return { izin: true };
      }
      // the request that frees a place is the (count - limit + 1)-th oldest
      const serbest = kayitlar[kayitlar.length - sinir] ?? kayitlar[0] ?? simdi;
      return { izin: false, sn: Math.max(1, Math.ceil((serbest + PENCERE_MS - simdi) / 1000)) };
    },
  };
}

/**
 * The sheets plug behind the budget. A request over the share is not sent: it answers `kota`, the executor turns that
 * into "waiting", and the waiting list retries after `sonBekleme()` seconds. No sleeping, no hidden queue.
 */
export function butceliPlug(plug: SheetsPlug, butce: Butce, simdi: () => number, oncelik: () => Oncelik = () => "kayit"): SheetsPlug & { sonBekleme(): number | null } {
  // a plug that says it has no budget (the database plug: nothing here is metered) is passed through untouched
  if ((plug as { butcesiz?: unknown }).butcesiz === true) return { ...plug, sonBekleme: () => null };
  let bekleme: number | null = null;
  const kapi = <T>(is: () => Promise<Sonuc<T>>): Promise<Sonuc<T>> => {
    const k = butce.dene(oncelik(), simdi());
    if (k.izin) return is();
    bekleme = k.sn;
    return Promise.resolve(red("kota"));
  };
  return {
    sonBekleme: () => bekleme,
    oku: (d, a) => kapi(() => plug.oku(d, a)),
    okuCok: (d, a) => kapi(() => plug.okuCok(d, a)),
    yaz: (d, a, v) => kapi(() => plug.yaz(d, a, v)),
    yazCok: (d, l, b) => kapi(() => plug.yazCok(d, l, b)),
    bilgi: (d) => kapi(() => plug.bilgi(d)),
    duzenle: (d, i) => kapi(() => plug.duzenle(d, i)),
    yapi: (d) => kapi(() => plug.yapi(d)),
  };
}

/**
 * Devices that are working now, from their heartbeats. A device's own clock is never trusted (D-60): a device is active
 * while its heartbeat NUMBER keeps moving, judged by this device's own time of first seeing each number.
 */
export interface Kalp {
  cihaz: string;
  sayac: number;
}
export interface KalpGozlemi {
  sayac: number;
  /** When THIS device first saw `sayac`. */
  gordum: number;
}

export function kalpleriGuncelle(onceki: ReadonlyMap<string, KalpGozlemi>, simdi: readonly Kalp[], yerelSimdi: number): Map<string, KalpGozlemi> {
  const yeni = new Map<string, KalpGozlemi>();
  for (const k of simdi) {
    const e = onceki.get(k.cihaz);
    yeni.set(k.cihaz, e && e.sayac === k.sayac ? e : { sayac: k.sayac, gordum: yerelSimdi });
  }
  return yeni;
}

/** Active devices: every one whose heartbeat moved within `pencereMs` of this device's time. This device always counts. */
export function aktifCihazSayisi(gozlem: ReadonlyMap<string, KalpGozlemi>, kendi: string, yerelSimdi: number, pencereMs = 90_000): number {
  let n = 0;
  let kendiVar = false;
  for (const [cihaz, g] of gozlem) {
    if (cihaz === kendi) kendiVar = true;
    if (cihaz === kendi || yerelSimdi - g.gordum <= pencereMs) n++;
  }
  return kendiVar ? n : n + 1;
}
