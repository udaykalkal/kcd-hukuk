import { useEffect, useRef, type ReactNode } from "react";
import { Ikon, type IkonAd } from "../app/Ikon";

const ANAHTAR = "kcd2:pencere:";

/** S 480 · M 640 · L 880 · XL 1120. The old words (dar, orta, genis) still map onto S, M and L until the last caller is moved. */
export type PencereBoyutu = "S" | "M" | "L" | "XL" | "dar" | "orta" | "genis";
const BOYUT_SINIFI: Record<PencereBoyutu, string> = { S: "pw-s", M: "pw-m", L: "pw-l", XL: "pw-xl", dar: "pw-s", orta: "pw-m", genis: "pw-l" };

function kayitliBoy(ad: string): { en: number; boy: number } | null {
  try {
    const h = JSON.parse(localStorage.getItem(ANAHTAR + ad) ?? "null") as { en?: unknown; boy?: unknown } | null;
    return h && typeof h.en === "number" && typeof h.boy === "number" ? { en: h.en, boy: h.boy } : null;
  } catch {
    return null;
  }
}

/**
 * The one pop-up window of the program: a title, a close button, a body that scrolls, and a corner the lawyer drags to
 * resize it. The size a person gives a window is kept on that device under the window's title. Escape and a click
 * outside close it; `disKapatir={false}` keeps a half-filled form open on a stray click. `alt` is a footer that stays at
 * the bottom of the window (the buttons of a tool that belong to the whole window).
 */
export function Pencere({ baslik, altBaslik, ikon, onKapat, children, boyut = "M", disKapatir = true, alt, sinif }: { baslik: string; altBaslik?: string; /** The kind the window is about (from `ikonHaritasi`), drawn before the title. */ ikon?: IkonAd; onKapat: () => void; children: ReactNode; boyut?: PencereBoyutu; disKapatir?: boolean; alt?: ReactNode; sinif?: string }) {
  const kutu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = kutu.current;
    if (!el) return;
    const k = kayitliBoy(baslik);
    if (k) {
      el.style.width = `${k.en}px`;
      el.style.height = `${k.boy}px`;
    }
    if (typeof ResizeObserver === "undefined") return;
    let ilk = true;
    const izle = new ResizeObserver(() => {
      if (ilk) { ilk = false; return; }
      // only a size the person set by hand carries an inline style
      if (!el.style.width) return;
      try {
        localStorage.setItem(ANAHTAR + baslik, JSON.stringify({ en: Math.round(el.offsetWidth), boy: Math.round(el.offsetHeight) }));
      } catch { /* a full or closed store only loses the remembered size */ }
    });
    izle.observe(el);
    return () => izle.disconnect();
  }, [baslik]);
  useEffect(() => {
    const tus = (e: KeyboardEvent) => { if (e.key === "Escape") onKapat(); };
    window.addEventListener("keydown", tus);
    return () => window.removeEventListener("keydown", tus);
  }, [onKapat]);
  return (
    <div className="scrim" onClick={disKapatir ? onKapat : undefined}>
      <div ref={kutu} className={`cmd pencere ${BOYUT_SINIFI[boyut]}${sinif ? ` ${sinif}` : ""}`} role="dialog" aria-modal="true" aria-label={baslik} onClick={(e) => e.stopPropagation()}>
        <header className="pencere-h">
          {ikon ? <span className="pencere-ikon"><Ikon ad={ikon} /></span> : null}
          <h2>{baslik}{altBaslik ? <span className="sub">{altBaslik}</span> : null}</h2>
          <button type="button" className="btn ghost icon" aria-label="Pencereyi kapat" title="Kapat (Esc)" onClick={onKapat}>✕</button>
        </header>
        <div className="pencere-g">{children}</div>
        {alt ? <footer className="pencere-a">{alt}</footer> : null}
      </div>
    </div>
  );
}
