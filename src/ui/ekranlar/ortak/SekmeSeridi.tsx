import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AcilirMenu } from "./AcilirMenu";

export interface SekmeTanimi<T extends string> {
  ad: T;
  ikon?: ReactNode;
}

const DIGER_GENISLIK = 84;
const BOSLUK = 2;

/**
 * A tab row that never cuts a letter and never scrolls sideways (19-F2-02): when the tabs do not fit their row, the ones that
 * fit stay and the rest go into one "Diğer ▾" menu; the chosen tab is always one of the visible ones. The widths are read
 * from the real buttons once (all are drawn on the first pass), then kept, so a resize only does arithmetic.
 */
export function SekmeSeridi<T extends string>({ sekmeler, secili, onSec, etiket }: { sekmeler: readonly SekmeTanimi<T>[]; secili: T; onSec: (ad: T) => void; etiket?: string }) {
  const kap = useRef<HTMLDivElement>(null);
  const genislikler = useRef(new Map<string, number>());
  const [sigan, setSigan] = useState<number>(sekmeler.length);
  const anahtar = sekmeler.map((s) => s.ad).join("|");

  useLayoutEffect(() => {
    const el = kap.current;
    if (!el) return;
    const hesapla = () => {
      const bos = el.clientWidth;
      el.querySelectorAll<HTMLElement>("[data-sekme]").forEach((b) => {
        // the natural width: a tab that grows to fill the row would be read too wide
        const once = b.style.flex;
        b.style.flex = "0 0 auto";
        const g = b.getBoundingClientRect().width;
        b.style.flex = once;
        if (g > 0) genislikler.current.set(b.dataset.sekme ?? "", g);
      });
      const w = sekmeler.map((s) => genislikler.current.get(s.ad) ?? 0);
      if (bos <= 0 || w.some((x) => x === 0)) return setSigan(sekmeler.length);
      const alan = bos - 4;
      const toplam = w.reduce((t, x) => t + x + BOSLUK, 0);
      if (toplam <= alan) return setSigan(sekmeler.length);
      let n = 0;
      let kullan = DIGER_GENISLIK;
      while (n < w.length && kullan + (w[n] ?? 0) + BOSLUK <= alan) kullan += (w[n] ?? 0) + BOSLUK, n++;
      setSigan(Math.max(1, n));
    };
    hesapla();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(hesapla);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anahtar]);

  const secIdx = sekmeler.findIndex((s) => s.ad === secili);
  const hepsi = sigan >= sekmeler.length;
  let gorunen = hepsi ? [...sekmeler] : sekmeler.slice(0, sigan);
  if (!hepsi && secIdx >= sigan) gorunen = [...gorunen.slice(0, Math.max(0, sigan - 1)), sekmeler[secIdx] as SekmeTanimi<T>];
  const gizli = hepsi ? [] : sekmeler.filter((s) => !gorunen.includes(s));

  return (
    <div className="tabs sekme-seridi" role="tablist" aria-label={etiket} ref={kap}>
      {gorunen.map((s) => (
        <button key={s.ad} type="button" className="tab" role="tab" data-sekme={s.ad} aria-selected={secili === s.ad} onClick={() => onSec(s.ad)}>{s.ikon}{s.ad}</button>
      ))}
      {gizli.length > 0 ? (
        <AcilirMenu etiket="Diğer ▾" ad="Diğer sekmeler" sinif="tab sekme-diger">
          {(kapat) => gizli.map((s) => <button key={s.ad} type="button" role="menuitem" className="mi" onClick={() => { kapat(); onSec(s.ad); }}>{s.ad}</button>)}
        </AcilirMenu>
      ) : null}
    </div>
  );
}
