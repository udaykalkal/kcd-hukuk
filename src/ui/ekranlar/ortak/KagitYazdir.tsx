import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Takes a print sheet away only at the person's next touch or key in the page. Safari reports "after print" at once and
 * reads the page later, so neither that report nor a timer may remove it: the paper would come out blank.
 */
export function useKagitKaldir(acik: boolean, onBitti: () => void): void {
  useEffect(() => {
    if (!acik) return;
    window.addEventListener("pointerdown", onBitti, { once: true, capture: true });
    window.addEventListener("keydown", onBitti, { once: true, capture: true });
    return () => {
      window.removeEventListener("pointerdown", onBitti, { capture: true });
      window.removeEventListener("keydown", onBitti, { capture: true });
    };
  }, [acik, onBitti]);
}

/** A sheet drawn only while printing, on A4, with the program around it hidden (hesapYazdir.css). It prints as it appears. */
export function KagitYazdir({ onBitti, children, sinif }: { onBitti: () => void; children: ReactNode; /** A sheet with its own layout. */ sinif?: string }) {
  useEffect(() => {
    window.print();
  }, []);
  useKagitKaldir(true, onBitti);
  return createPortal(
    <div className="hk-yazdir-kok" aria-hidden="true">
      <article className={sinif ? `hk-yazdir ${sinif}` : "hk-yazdir"}>{children}</article>
    </div>,
    document.body,
  );
}
