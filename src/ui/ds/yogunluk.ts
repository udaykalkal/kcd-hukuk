import { useEffect, useSyncExternalStore } from "react";
import { VARSAYILAN_YOGUNLUK, yogunlukOku, YOGUNLUKLAR, type YogunlukId } from "../../cekirdek/boyut";

const ANAHTAR = "kcd2:boyut:yogunluk";
const dinleyenler = new Set<() => void>();

function oku(): YogunlukId {
  try {
    return yogunlukOku(localStorage.getItem(ANAHTAR));
  } catch {
    return VARSAYILAN_YOGUNLUK;
  }
}

let simdiki = oku();

function koy(y: YogunlukId): void {
  simdiki = y;
  try {
    localStorage.setItem(ANAHTAR, y);
  } catch { /* the choice then lasts until the page closes */ }
  dinleyenler.forEach((d) => d());
}

function abone(d: () => void): () => void {
  dinleyenler.add(d);
  return () => dinleyenler.delete(d);
}

/**
 * Row density of every table (Sıkı 32 · Rahat 40 · Geniş 48 px), one choice per device. It is applied as a class on the
 * page root (`yog-siki`, `yog-rahat`, `yog-genis`) that sets the row height token; call it once in the shell and in the setting.
 */
export function useYogunluk(): [YogunlukId, (y: YogunlukId) => void] {
  const y = useSyncExternalStore(abone, () => simdiki, () => simdiki);
  useEffect(() => {
    const kok = document.documentElement;
    for (const k of YOGUNLUKLAR) kok.classList.toggle(`yog-${k.id}`, k.id === y);
  }, [y]);
  return [y, koy];
}
