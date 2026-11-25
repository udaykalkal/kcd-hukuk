import { useSyncExternalStore } from "react";
import type { AdayDurumu, HukukiSoru, Puan } from "../../../alan/belge/sorgular";
import type { KararOzeti } from "../../../servis/ictihat";

/** One candidate of a legal question and where the lawyer is with it. */
export interface EmsalAday {
  k: KararOzeti;
  puan?: Puan;
  durum: AdayDurumu;
  /** The one word of why it was set aside. */
  neden?: string;
}

/** The candidates of one legal question. */
export interface EmsalSonucu {
  soru: HukukiSoru;
  asama: "araniyor" | "puanlaniyor" | "hazir";
  adaylar: EmsalAday[];
  hata?: string;
}

/** The emsal work of one open draft: the questions the lawyer is working with and the candidates of each. */
export interface EmsalCalisma {
  asama: "bos" | "okunuyor" | "sorular" | "sonuc";
  sorular: HukukiSoru[];
  sonuclar: EmsalSonucu[];
  hata?: string;
}

const BOS: EmsalCalisma = { asama: "bos", sorular: [], sonuclar: [] };
// the work lives while the page is open: switching tabs or opening a decision does not lose it
const calismalar = new Map<string, EmsalCalisma>();
const dinleyici = new Set<() => void>();

export function emsalOku(taslakId: string): EmsalCalisma {
  return calismalar.get(taslakId) ?? BOS;
}

export function emsalYaz(taslakId: string, f: (c: EmsalCalisma) => EmsalCalisma): void {
  calismalar.set(taslakId, f(emsalOku(taslakId)));
  for (const fn of dinleyici) fn();
}

/** A candidate's state changes; the others stay. */
export function adayDurumu(taslakId: string, kimlik: string, durum: AdayDurumu, neden?: string): void {
  emsalYaz(taslakId, (c) => ({
    ...c,
    sonuclar: c.sonuclar.map((s) => ({
      ...s,
      adaylar: s.adaylar.map((a) => {
        if (a.k.kimlik !== kimlik) return a;
        // what was added stays added when it is opened again
        if (a.durum === "eklendi" && durum === "incelendi") return a;
        const { neden: _eski, ...kalan } = a;
        void _eski;
        return { ...kalan, durum, ...(neden ? { neden } : {}) };
      }),
    })),
  }));
}

export function useEmsal(taslakId: string): EmsalCalisma {
  return useSyncExternalStore(
    (fn) => {
      dinleyici.add(fn);
      return () => {
        dinleyici.delete(fn);
      };
    },
    () => emsalOku(taslakId),
    () => emsalOku(taslakId),
  );
}

/** For tests: forget every draft's work. */
export function emsalTemizle(): void {
  calismalar.clear();
  for (const fn of dinleyici) fn();
}
