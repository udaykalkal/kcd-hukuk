import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Ikon, type IkonAd } from "../app/Ikon";

export interface SegmentSecenegi {
  id: string;
  ad: string;
  /** A count shown after the name. */
  sayi?: number;
  /** An icon before the name (from `ikonHaritasi`). */
  ikon?: IkonAd;
}

/**
 * The one segmented control of the program: compact, left-aligned, never stretched over the whole width (file tabs, Mali,
 * Takvim, Hukuk's seven tabs, Belgeler · Şablonlar). `tur="sekme"` (default) is a tab row that switches a page's panel;
 * `tur="secim"` is a choice of one value (a radio group). The arrow keys, Home and End move the choice. A row that does not
 * fit its window scrolls sideways and fades at the cut edge: no arrow button, no cut letter, and the chosen segment is
 * always brought into view. Height 32, 44 on touch.
 */
export function Segment({ etiket, secenekler, deger, onDegis, tur = "sekme", panel }: {
  etiket: string;
  secenekler: readonly SegmentSecenegi[];
  deger: string;
  onDegis: (id: string) => void;
  tur?: "sekme" | "secim";
  /** The id of the panel a tab shows (tab rows only), for `aria-controls`. */
  panel?: (id: string) => string;
}) {
  const kap = useRef<HTMLDivElement>(null);
  const [tasma, setTasma] = useState({ sol: false, sag: false });
  const olc = useCallback(() => {
    const k = kap.current;
    if (!k) return;
    const sol = k.scrollLeft > 1;
    const sag = k.scrollLeft + k.clientWidth < k.scrollWidth - 1;
    setTasma((o) => (o.sol === sol && o.sag === sag ? o : { sol, sag }));
  }, []);
  // measured again when the segments or their counts change (a text key: the array itself is new on every render)
  const anahtar = secenekler.map((s) => `${s.id}:${s.ad}:${s.sayi ?? ""}`).join("|");
  useEffect(() => {
    olc();
    const k = kap.current;
    if (!k || typeof ResizeObserver === "undefined") return undefined;
    const r = new ResizeObserver(olc);
    r.observe(k);
    return () => r.disconnect();
  }, [olc, anahtar]);
  useEffect(() => {
    kap.current?.querySelector<HTMLElement>('[aria-checked="true"], [aria-selected="true"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    olc();
  }, [deger, olc]);
  const sekme = tur === "sekme";
  function tus(e: KeyboardEvent<HTMLDivElement>) {
    const i = secenekler.findIndex((s) => s.id === deger);
    const git = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? secenekler.length - 1 : null;
    if (git === null) return;
    const hedef = secenekler[Math.min(secenekler.length - 1, Math.max(0, git))];
    if (!hedef) return;
    e.preventDefault();
    onDegis(hedef.id);
    kap.current?.querySelectorAll<HTMLElement>("button")[secenekler.indexOf(hedef)]?.focus();
  }
  return (
    <div
      ref={kap}
      className={`segment${tasma.sol ? " tasma-sol" : ""}${tasma.sag ? " tasma-sag" : ""}`}
      role={sekme ? "tablist" : "radiogroup"}
      aria-label={etiket}
      onScroll={olc}
      onKeyDown={tus}
    >
      {secenekler.map((s) => {
        const secili = s.id === deger;
        return (
          <button
            key={s.id}
            type="button"
            className="tab segment-dugme"
            role={sekme ? "tab" : "radio"}
            {...(sekme ? { "aria-selected": secili } : { "aria-checked": secili })}
            {...(sekme && panel ? { "aria-controls": panel(s.id) } : {})}
            tabIndex={secili ? 0 : -1}
            onClick={() => onDegis(s.id)}
          >
            {s.ikon ? <Ikon ad={s.ikon} /> : null}
            {s.ad}
            {s.sayi !== undefined ? <span className="count">{s.sayi.toLocaleString("tr-TR")}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
