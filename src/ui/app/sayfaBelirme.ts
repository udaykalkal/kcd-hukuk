import { useLayoutEffect, useRef, type RefObject } from "react";
import { sayfaKimligi } from "./geri";

/** A page that was just reached fades in over this long (2.33). */
export const SAYFA_BELIRME = 180;

/**
 * The fade of a page change: it explains that another page is here. Only the opacity moves, so nothing is covered, clicks
 * and "Back" and the scroll of a list are left alone. A tab or a filter of the same page does not fade, the paper editor
 * never does, and nothing moves where less motion is wanted.
 */
export function useSayfaBelirme(govde: RefObject<HTMLElement | null>, adres: string): void {
  const onceki = useRef(sayfaKimligi(adres));
  useLayoutEffect(() => {
    const kimlik = sayfaKimligi(adres);
    const eski = onceki.current;
    onceki.current = kimlik;
    if (kimlik === eski || kimlik.startsWith("belge:") || eski.startsWith("belge:")) return;
    const el = govde.current;
    if (!el?.animate || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    el.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: SAYFA_BELIRME, easing: "cubic-bezier(.2, .7, .2, 1)" });
  }, [adres, govde]);
}
