import { useEffect, useState, type ButtonHTMLAttributes } from "react";

/** How long a button that stays on the screen says it saved. */
export const KAYDEDILDI_SURESI = 1500;
const KAYDEDILDI = "Kaydedildi ✓";

/**
 * The one save button (2.33). While the write is on its way it says so, cannot be pressed and keeps its width. Where the
 * window stays open, raise `kaydedildi` by one after the database has answered: it says "Kaydedildi ✓" for 1.5 s. Where
 * the window closes, the notice of the command is enough. A save that failed brings the word back; the notice says why
 * and what was typed stays.
 */
export function KaydetDugmesi({ calisiyor = false, kaydedildi = 0, sirasinda = "Kaydediliyor…", className = "btn primary", disabled = false, type = "submit", children, ...kalan }: ButtonHTMLAttributes<HTMLButtonElement> & { calisiyor?: boolean; kaydedildi?: number; sirasinda?: string }) {
  const [yeni, setYeni] = useState(false);
  useEffect(() => {
    if (!kaydedildi) return;
    setYeni(true);
    const t = setTimeout(() => setYeni(false), KAYDEDILDI_SURESI);
    return () => clearTimeout(t);
  }, [kaydedildi]);
  const bitti = yeni && !calisiyor;
  const yazi = calisiyor ? sirasinda : bitti ? KAYDEDILDI : children;
  // the other word is held unseen under the one shown, so the button is as wide for both
  const es = (calisiyor || bitti) && typeof children === "string" ? children : sirasinda;
  return (
    <button {...kalan} type={type} className={className} disabled={disabled || calisiyor} aria-busy={calisiyor || undefined}>
      <span className="kd" data-es={es}>{yazi}</span>
    </button>
  );
}
