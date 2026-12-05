import { odagiSinirla } from "./pencereOdagi";
import { KaydetDugmesi } from "./KaydetDugmesi";
import { useEffect, useRef, type ReactNode } from "react";
import { Ikon, type IkonAd } from "../app/Ikon";

/**
 * The two sizes of a window: S 480 and M 640, centred; a long picker uses the side sheet (`kenar`, 480). L 880 and XL 1120 are
 * the old sizes: they still work so no screen breaks, but a screen that is touched moves to S, M or `kenar` (19-DS-03).
 */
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
export function Pencere({ baslik, altBaslik, ikon, onKapat, children, boyut = "M", kenar = false, disKapatir = true, alt, sinif }: { baslik: string; altBaslik?: string; /** The kind the window is about (from `ikonHaritasi`), drawn before the title. */ ikon?: IkonAd; onKapat: () => void; children: ReactNode; boyut?: PencereBoyutu; /** A side sheet from the right edge (480, full height) for a long picker or a long form; `boyut` is ignored. */ kenar?: boolean; disKapatir?: boolean; alt?: ReactNode; sinif?: string }) {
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
  // development only: one filled button per window (docs/TASARIM.md). A second filled button is a design mistake, not a crash.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const dolu = kutu.current?.querySelectorAll(".btn.primary, .btn.danger.dolu").length ?? 0;
    if (dolu > 1) console.warn(`Pencere "${baslik}": ${dolu} dolu düğme var; bir pencerede tek dolu düğme olur.`);
  });
  return (
    <div className={`scrim${kenar ? " scrim-kenar" : ""}`} onClick={disKapatir ? onKapat : undefined}>
      <div ref={kutu} tabIndex={-1} className={`cmd pencere ${kenar ? "pencere-kenar" : BOYUT_SINIFI[boyut]}${sinif ? ` ${sinif}` : ""}`} role="dialog" aria-modal="true" aria-label={baslik} onClick={(e) => e.stopPropagation()}>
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

/**
 * The footer of every window (pass it as `alt`): "Vazgeç" first, then the one filled action, both on the right. The action is
 * filled blue, or red when it removes something (`tehlike`, and its words say the thing it does: "Dosyayı kapat", never plain
 * "Kapat"). `form` is the id of the form the action sends, so a button in the footer can send a form in the body. A window with
 * no action of its own (a viewer) passes only `vazgec` and gets one quiet button.
 */
export function PencereAlt({ onVazgec, vazgec = "Vazgeç", eylem, onEylem, form, tehlike = false, devreDisi = false, calisiyor = false, sirasinda }: { onVazgec: () => void; vazgec?: string; eylem?: string; onEylem?: () => void; form?: string; tehlike?: boolean; devreDisi?: boolean; calisiyor?: boolean; sirasinda?: string }) {
  return (
    <>
      <button type="button" className="btn" onClick={onVazgec}>{vazgec}</button>
      {eylem ? (
        <KaydetDugmesi
          type={form ? "submit" : "button"}
          className={`btn ${tehlike ? "danger dolu" : "primary"}`}
          {...(form ? { form } : {})}
          disabled={devreDisi}
          calisiyor={calisiyor}
          {...(sirasinda ? { sirasinda } : {})}
          {...(onEylem ? { onClick: onEylem } : {})}
        >{eylem}</KaydetDugmesi>
      ) : null}
    </>
  );
}
