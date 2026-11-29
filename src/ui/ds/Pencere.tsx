import { odagiSinirla } from "./pencereOdagi";
import { useEffect, useRef, type ReactNode } from "react";
import { Ikon, type IkonAd } from "../app/Ikon";

/** S 480 · M 640 · L 880 · XL 1120. */
export type PencereBoyutu = "S" | "M" | "L" | "XL";
const BOYUT_SINIFI: Record<PencereBoyutu, string> = { S: "pw-s", M: "pw-m", L: "pw-l", XL: "pw-xl" };

/** The open windows, the one opened last on top: Escape belongs to that one only, so a window opened from another closes alone. */
const ACIK_PENCERELER: symbol[] = [];

/**
 * The one pop-up window of the program, drawn as Apple's sheet: a white card, a title with a round close button, a body
 * that scrolls and keeps its distance from every edge. On a phone it rises from the bottom with a grabber. Escape and a
 * click outside close it; `disKapatir={false}` keeps a half-filled form open on a stray click. `alt` is a footer that
 * stays at the bottom of the window (the buttons of a tool that belong to the whole window).
 */
export function Pencere({ baslik, altBaslik, ikon, onKapat, children, boyut = "M", disKapatir = true, alt, sinif }: { baslik: string; altBaslik?: string; /** The kind the window is about (from `ikonHaritasi`), drawn before the title. */ ikon?: IkonAd; onKapat: () => void; children: ReactNode; boyut?: PencereBoyutu; disKapatir?: boolean; alt?: ReactNode; sinif?: string }) {
  const kutu = useRef<HTMLDivElement>(null);
  const kapat = useRef(onKapat);
  kapat.current = onKapat;
  useEffect(() => {
    const once = document.activeElement;
    const panel = kutu.current;
    if (panel && !panel.contains(once)) panel.focus({ preventScroll: true });
    const ben = Symbol("pencere");
    ACIK_PENCERELER.push(ben);
    const tus = (e: KeyboardEvent) => {
      if (ACIK_PENCERELER.at(-1) !== ben || !panel || e.defaultPrevented) return;
      if (e.key === "Escape") kapat.current();
      else odagiSinirla(e, panel);
    };
    window.addEventListener("keydown", tus);
    return () => {
      window.removeEventListener("keydown", tus);
      const ustte = ACIK_PENCERELER.at(-1) === ben;
      ACIK_PENCERELER.splice(ACIK_PENCERELER.indexOf(ben), 1);
      if (ustte && once instanceof HTMLElement && once.isConnected) once.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div className="scrim" onClick={disKapatir ? onKapat : undefined}>
      <div ref={kutu} tabIndex={-1} className={`cmd pencere ${BOYUT_SINIFI[boyut]}${sinif ? ` ${sinif}` : ""}`} role="dialog" aria-modal="true" aria-label={baslik} onClick={(e) => e.stopPropagation()}>
        <header className="pencere-h">
          {ikon ? <span className="pencere-ikon"><Ikon ad={ikon} /></span> : null}
          <h2>{baslik}{altBaslik ? <span className="sub">{altBaslik}</span> : null}</h2>
          <button type="button" className="btn ghost icon" aria-label="Pencereyi kapat" title="Kapat (Esc)" onClick={onKapat}><Ikon ad="kapat" /></button>
        </header>
        <div className="pencere-g">{children}</div>
        {alt ? <footer className="pencere-a">{alt}</footer> : null}
      </div>
    </div>
  );
}
