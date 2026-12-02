import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Under this width the list is a sheet at the foot of the screen (as every menu of the program). */
const TELEFON = 600;
/** The tallest the list grows; it scrolls inside itself beyond that or beyond the free space. */
const EN_BOY = 420;
const KENAR = 8;
/** The list keeps clear of the page header when it opens upward. */
const UST_BASLIK = 60;

interface Yer {
  left: number;
  width: number;
  maxH: number;
  top?: number;
  bottom?: number;
  sayfa: boolean;
}

/**
 * The ONE list of the assistant's box, however it was opened (＋ or a typed "/"). It is drawn in a layer of its own on the page, so
 * no scrolling parent can cut it; it is as wide as the box, opens above the box when there is room (or more room than below) and
 * below it otherwise, never covers the box, never leaves the window (its height is the smaller of its content and the free
 * space), and scrolls inside itself. On a phone it is the sheet at the foot of the screen.
 */
export function GorevKatmani({ ankraj, adi, children, odakSira }: { ankraj: HTMLElement | null; adi: string; children: ReactNode; /** The index of the highlighted item, kept in view. */ odakSira?: number }) {
  const ic = useRef<HTMLDivElement>(null);
  const [yer, setYer] = useState<Yer | null>(null);

  useLayoutEffect(() => {
    if (!ankraj) return undefined;
    const yerlestir = () => {
      const r = ankraj.getBoundingClientRect();
      const vh = window.innerHeight;
      if (window.innerWidth <= TELEFON) {
        setYer((o) => (o?.sayfa ? o : { left: 0, width: window.innerWidth, maxH: Math.round(vh * 0.6), bottom: 0, sayfa: true }));
        return;
      }
      const ust = r.top - UST_BASLIK;
      const alt = vh - r.bottom - KENAR;
      const ihtiyac = Math.min(ic.current?.scrollHeight ?? EN_BOY, EN_BOY);
      const yukari = ust >= ihtiyac || ust >= alt;
      const bos = Math.max(96, (yukari ? ust : alt) - 4);
      const yeni: Yer = { left: Math.round(r.left), width: Math.round(r.width), maxH: Math.round(Math.min(EN_BOY, bos)), sayfa: false, ...(yukari ? { bottom: Math.round(vh - r.top + 4) } : { top: Math.round(r.bottom + 4) }) };
      setYer((o) => (o && o.left === yeni.left && o.width === yeni.width && o.maxH === yeni.maxH && o.top === yeni.top && o.bottom === yeni.bottom && !o.sayfa ? o : yeni));
    };
    yerlestir();
    const izle = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(yerlestir);
    izle?.observe(ankraj);
    if (ic.current) izle?.observe(ic.current);
    window.addEventListener("resize", yerlestir);
    window.addEventListener("scroll", yerlestir, true);
    return () => {
      izle?.disconnect();
      window.removeEventListener("resize", yerlestir);
      window.removeEventListener("scroll", yerlestir, true);
    };
  }, [ankraj]);

  // the highlighted item stays in view inside the list
  useEffect(() => {
    if (odakSira === undefined) return;
    ic.current?.querySelector<HTMLElement>('[data-secili="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [odakSira, children]);

  if (!ankraj) return null;
  const stil = yer
    ? { left: yer.left, width: yer.width, maxHeight: yer.maxH, ...(yer.top !== undefined ? { top: yer.top } : {}), ...(yer.bottom !== undefined ? { bottom: yer.bottom } : {}) }
    : { visibility: "hidden" as const, left: 0, top: 0 };
  return createPortal(
    <div ref={ic} className={`bst-katman${yer?.sayfa ? " bst-sayfa" : ""}`} role="menu" aria-label={adi} style={stil} onMouseDown={(e) => e.preventDefault()}>
      {children}
    </div>,
    document.body,
  );
}
