import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";

/** A list or table longer than this draws only the rows on screen (docs/PLAN.md 5.13). */
export const SANAL_ESIK = 100;
/** Rows kept drawn above and below the screen, so a fast scroll never shows a blank. */
const TASMA = 8;
/** A row's height before it is measured. */
const TAHMIN = 56;

export interface Aralik {
  bas: number;
  son: number;
}

/**
 * Which rows are drawn. `ofset(i)` is where row i starts (the sum of the heights before it); `ust` and `alt` bound the visible
 * part of the list, in the same units. Pure, so it is tested without a browser.
 */
export function gorunenAralik(adet: number, ofset: (i: number) => number, ust: number, alt: number, tasma = TASMA): Aralik {
  if (adet === 0) return { bas: 0, son: 0 };
  let a = 0;
  let b = adet;
  // the first row that ends below the top edge
  while (a < b) {
    const o = (a + b) >> 1;
    if (ofset(o + 1) <= ust) a = o + 1;
    else b = o;
  }
  const ilk = a;
  a = ilk;
  b = adet;
  // the first row that starts at or below the bottom edge
  while (a < b) {
    const o = (a + b) >> 1;
    if (ofset(o) < alt) a = o + 1;
    else b = o;
  }
  return { bas: Math.max(0, ilk - tasma), son: Math.min(adet, a + tasma) };
}

function kaydiran(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if (o === "auto" || o === "scroll") return p;
  }
  return null;
}

/**
 * Windowing for a long list. Heights are measured as rows are drawn (a row not yet seen counts as the average of the seen
 * ones), so every density and every row shape works. Keyboard: the arrows, Home and End move between rows even when the
 * next row is not drawn yet; every drawn row says its place (`aria-posinset` of `aria-setsize`) to a screen reader.
 */
export function useSanal(adet: number, konteyner: RefObject<HTMLElement | null>) {
  const etkin = adet > SANAL_ESIK;
  const yukseklik = useRef<number[]>([]);
  const [aralik, setAralik] = useState<Aralik>({ bas: 0, son: Math.min(adet, 24) });
  const [odak, setOdak] = useState<number | null>(null);
  const odakRef = useRef<number | null>(null);
  odakRef.current = odak;

  const ortalama = () => {
    const y = yukseklik.current;
    let t = 0;
    let n = 0;
    for (const h of y) if (h) { t += h; n++; }
    return n ? t / n : TAHMIN;
  };
  const ofsetKur = useCallback(() => {
    const o = ortalama();
    const y = yukseklik.current;
    const dizi = new Float64Array(adet + 1);
    for (let i = 0; i < adet; i++) dizi[i + 1] = (dizi[i] ?? 0) + (y[i] || o);
    return dizi;
  }, [adet]);

  const hesapla = useCallback(() => {
    const el = konteyner.current;
    if (!etkin || !el) return;
    const k = kaydiran(el);
    const kutu = el.getBoundingClientRect();
    const ustKenar = k ? k.getBoundingClientRect().top : 0;
    const gorus = k ? k.clientHeight || window.innerHeight : window.innerHeight;
    // the list's own top, seen from the scrolling box's top edge: negative once scrolled past
    const ust = ustKenar - kutu.top;
    const dizi = ofsetKur();
    const a = gorunenAralik(adet, (i) => dizi[i] ?? 0, ust, ust + gorus);
    const f = odakRef.current;
    const bas = f === null ? a.bas : Math.min(a.bas, Math.max(0, f - TASMA));
    const son = f === null ? a.son : Math.max(a.son, Math.min(adet, f + TASMA + 1));
    setAralik((o) => (o.bas === bas && o.son === son ? o : { bas, son }));
  }, [adet, etkin, konteyner, ofsetKur]);

  useEffect(() => {
    const el = konteyner.current;
    if (!etkin || !el) return undefined;
    const k = kaydiran(el);
    const hedef: HTMLElement | Window = k ?? window;
    let kare = 0;
    const iste = () => {
      if (kare) return;
      kare = requestAnimationFrame(() => {
        kare = 0;
        hesapla();
      });
    };
    hedef.addEventListener("scroll", iste, { passive: true });
    window.addEventListener("resize", iste);
    hesapla();
    return () => {
      hedef.removeEventListener("scroll", iste);
      window.removeEventListener("resize", iste);
      if (kare) cancelAnimationFrame(kare);
    };
  }, [etkin, hesapla, konteyner]);

  // a new list (another tab, another filter) starts from the top with nothing measured
  useLayoutEffect(() => {
    yukseklik.current = [];
    setAralik({ bas: 0, son: Math.min(adet, 24) });
    setOdak(null);
  }, [adet]);

  // measure what is drawn, name every row's place, and settle a pending keyboard move
  useLayoutEffect(() => {
    const el = konteyner.current;
    if (!etkin || !el) return;
    const satirlar = Array.from(el.children).filter((c) => !c.hasAttribute("data-bosluk")) as HTMLElement[];
    let degisti = false;
    satirlar.forEach((s, i) => {
      const h = s.offsetHeight;
      if (h && yukseklik.current[aralik.bas + i] !== h) {
        yukseklik.current[aralik.bas + i] = h;
        degisti = true;
      }
      s.setAttribute("aria-setsize", String(adet));
      s.setAttribute("aria-posinset", String(aralik.bas + i + 1));
    });
    const f = odakRef.current;
    if (f !== null) {
      const hedef = satirlar[f - aralik.bas];
      if (hedef) {
        const g = hedef.querySelector<HTMLElement>("a, button, input, [tabindex]") ?? hedef;
        g.focus({ preventScroll: true });
        hedef.scrollIntoView({ block: "nearest" });
        setOdak(null);
      } else hesapla();
    }
    if (degisti) hesapla();
  });

  const ofset = etkin ? ofsetKur() : null;
  const bas = etkin ? Math.min(aralik.bas, adet) : 0;
  const son = etkin ? Math.min(aralik.son, adet) : adet;
  const ust = ofset ? ofset[bas] ?? 0 : 0;
  const alt = ofset ? (ofset[adet] ?? 0) - (ofset[son] ?? 0) : 0;

  function tus(e: KeyboardEvent<HTMLElement>) {
    if (!etkin) return;
    const gecerli = (e.target as HTMLElement).closest("[aria-posinset]");
    const no = Number(gecerli?.getAttribute("aria-posinset"));
    if (!gecerli || !no) return;
    const yon: Record<string, number> = { ArrowDown: no, ArrowUp: no - 2, Home: 0, End: adet - 1, PageDown: no + 8, PageUp: no - 10 };
    const hedef = yon[e.key];
    if (hedef === undefined) return;
    e.preventDefault();
    setOdak(Math.max(0, Math.min(adet - 1, hedef)));
  }

  return { etkin, bas, son, ust, alt, tus };
}
