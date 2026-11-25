import { useState, type KeyboardEvent } from "react";
import { kisitla, SAAT_MAX_PX, SAAT_MIN_PX, SAAT_VARSAYILAN_PX, saatYuksekligi } from "../../cekirdek/boyut";

const ANAHTAR = "kcd2:boyut:takvim-saat";

/**
 * Hour height of a time grid (40–72 px), changed with ⌘+ / ⌘− (⌘0 = default) while the grid has focus, and kept per
 * device. Put `tusla` on the grid's `onKeyDown` and use `px` as the height of one hour.
 */
export function useSaatYuksekligi(): { px: number; tusla: (e: KeyboardEvent<HTMLElement>) => void } {
  const [px, setPx] = useState(() => {
    try {
      const n = Number(localStorage.getItem(ANAHTAR));
      return Number.isFinite(n) && n > 0 ? kisitla(n, SAAT_MIN_PX, SAAT_MAX_PX) : SAAT_VARSAYILAN_PX;
    } catch {
      return SAAT_VARSAYILAN_PX;
    }
  });
  function tusla(e: KeyboardEvent<HTMLElement>) {
    if (!e.metaKey && !e.ctrlKey) return;
    const yeni = saatYuksekligi(px, e.key);
    if (yeni === null) return;
    e.preventDefault();
    setPx(yeni);
    try {
      localStorage.setItem(ANAHTAR, String(yeni));
    } catch { /* only the memory is lost */ }
  }
  return { px, tusla };
}
