import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * A sheet drawn only while printing, on A4, with the program around it hidden (hesapYazdir.css). It prints as soon as it
 * is shown and takes itself away when the print window closes.
 */
export function KagitYazdir({ onBitti, children }: { onBitti: () => void; children: ReactNode }) {
  useEffect(() => {
    window.print();
    window.addEventListener("afterprint", onBitti, { once: true });
    // a browser that never reports the end of printing: the sheet is taken away after a moment
    const t = setTimeout(onBitti, 2000);
    return () => {
      window.removeEventListener("afterprint", onBitti);
      clearTimeout(t);
    };
    // the sheet prints once, when it appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return createPortal(
    <div className="hk-yazdir-kok" aria-hidden="true">
      <article className="hk-yazdir">{children}</article>
    </div>,
    document.body,
  );
}
