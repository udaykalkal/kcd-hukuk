import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Ikon, type IkonAd } from "../app/Ikon";

export interface SekmeTanimi {
  id: string;
  ad: string;
  /** A count shown after the name, small and grey. */
  sayi?: number;
  /** An icon before the name (from `ikonHaritasi`). */
  ikon?: IkonAd;
}

/**
 * The sections of a page as light underlined tabs (release 2.21): grey words with an optional small count, the chosen one in
 * the look's colour with a 2.5 px line under it, a hairline under the whole row. `Segment` is no longer for this: it stays
 * only for switching a view (Hafta / Ay / Liste, Benim / Herkes). Only the chosen tab's body is on the page. A row wider than
 * its window scrolls sideways with a fade at the cut edge (never an arrow); the chosen tab is brought into view; the arrow keys,
 * Home and End move between the tabs. `panel(id)` names the panel a tab shows, for `aria-controls`.
 */
export function Sekmeler({ etiket, sekmeler, secili, onSec, panel }: { etiket: string; sekmeler: readonly SekmeTanimi[]; secili: string; onSec: (id: string) => void; panel?: (id: string) => string }) {
  const kap = useRef<HTMLDivElement>(null);
  const [tasma, setTasma] = useState({ sol: false, sag: false });
  const olc = useCallback(() => {
    const k = kap.current;
    if (!k) return;
    const sol = k.scrollLeft > 1;
    const sag = k.scrollLeft + k.clientWidth < k.scrollWidth - 1;
    setTasma((o) => (o.sol === sol && o.sag === sag ? o : { sol, sag }));
  }, []);
  // the row is measured again when its tabs or their counts change (a text key: the array itself is new on every render)
  const anahtar = sekmeler.map((s) => `${s.id}:${s.ad}:${s.sayi ?? ""}`).join("|");
  useEffect(() => {
    olc();
    const k = kap.current;
    if (!k || typeof ResizeObserver === "undefined") return undefined;
    const r = new ResizeObserver(olc);
    r.observe(k);
    return () => r.disconnect();
  }, [olc, anahtar]);
  // the chosen tab is never left behind the cut edge
  useEffect(() => {
    kap.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    olc();
  }, [secili, olc]);
  const tus = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = sekmeler.findIndex((s) => s.id === secili);
    const sonraki = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? sekmeler.length - 1 : null;
    const hedef = sonraki === null ? undefined : sekmeler[Math.min(sekmeler.length - 1, Math.max(0, sonraki))];
    if (!hedef) return;
    e.preventDefault();
    onSec(hedef.id);
    kap.current?.querySelectorAll<HTMLElement>('[role="tab"]')[sekmeler.indexOf(hedef)]?.focus();
  };
  return (
    <div className={`sekme-sar${tasma.sol ? " tasma-sol" : ""}${tasma.sag ? " tasma-sag" : ""}`}>
      <div ref={kap} className="sekmeler" role="tablist" aria-label={etiket} onScroll={olc} onKeyDown={tus}>
        {sekmeler.map((s) => (
          <button key={s.id} type="button" className="sekme" role="tab" tabIndex={secili === s.id ? 0 : -1} aria-selected={secili === s.id} {...(panel ? { "aria-controls": panel(s.id) } : {})} onClick={() => onSec(s.id)}>
            {s.ikon ? <Ikon ad={s.ikon} /> : null}
            {s.ad}
            {s.sayi !== undefined ? <span className="count">{s.sayi.toLocaleString("tr-TR")}</span> : null}
          </button>
        ))}
      </div>
    </div>
  );
}
