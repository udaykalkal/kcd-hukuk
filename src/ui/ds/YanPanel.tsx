import { odagiSinirla } from "./pencereOdagi";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Ikon } from "../app/Ikon";
import { Ayirici, useBolme, type Bolme } from "./Ayirici";

const AYAR = { varsayilan: 360, min: 300, max: 960, seritBoy: 40 } as const;

/** The widths from which a panel stands beside the page: the app's 1200 break. */
const YAN_YAN = "(min-width: 1200px)";

function dinle(f: () => void): () => void {
  if (typeof matchMedia !== "function") return () => undefined;
  const m = matchMedia(YAN_YAN);
  m.addEventListener("change", f);
  return () => m.removeEventListener("change", f);
}

/** True when the window is wide enough for a panel beside the page (always true where the window cannot be measured). */
export function useYanYana(): boolean {
  return useSyncExternalStore(dinle, () => typeof matchMedia !== "function" || matchMedia(YAN_YAN).matches, () => true);
}

/** Open or closed, whether it stands beside the page or is a sheet; one control for the header button, the shortcut and the panel. */
export interface YanKontrol {
  bolme: Bolme;
  yanYana: boolean;
  acik: boolean;
  /** Shows the panel when it is hidden (a draft that opened beside the page). */
  ac: () => void;
  degistir: () => void;
  kapat: () => void;
}

/**
 * The state of a side panel: its width and folded/open state are kept on this device under `kcd2:boyut:<ad>`; on a narrow
 * window the sheet's state lives here. ⌘⌥0 and ⌘\ (Ctrl on Windows) show and hide it from anywhere on the page.
 */
export function useYanKontrol(ad: string): YanKontrol {
  const bolme = useBolme(ad, AYAR);
  const yanYana = useYanYana();
  const [sayfa, setSayfa] = useState(false);
  const acik = yanYana ? !bolme.kapali : sayfa;
  const degistir = useCallback(() => (yanYana ? bolme.degistir() : setSayfa((a) => !a)), [yanYana, bolme]);
  const ac = useCallback(() => {
    if (yanYana) {
      if (bolme.kapali) bolme.degistir();
    } else setSayfa(true);
  }, [yanYana, bolme]);
  const kapat = useCallback(() => setSayfa(false), []);
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if ((e.altKey && e.code === "Digit0") || (!e.altKey && !e.shiftKey && (e.key === "\\" || e.code === "Backslash"))) {
        e.preventDefault();
        degistir();
      }
    };
    document.addEventListener("keydown", tus);
    return () => document.removeEventListener("keydown", tus);
  }, [degistir]);
  return { bolme, yanYana, acik, ac, degistir, kapat };
}

/** The header button that shows and hides a side panel (the sidebar-right glyph). `ad` is the panel's name in the label. */
export function YanDugme({ kontrol, ad = "Asistan", belirtili = `${ad}'ı`, etiketli = false }: { kontrol: YanKontrol; ad?: string; /** Also writes the name beside the sign on a phone (the file header). */ etiketli?: boolean; /** The name as the sentence needs it ("Belge panelini"); "Asistan'ı" by default. */ belirtili?: string }) {
  return (
    <button type="button" className="btn icon yan-dugme" aria-label={kontrol.acik ? `${belirtili} gizle` : `${belirtili} göster`} aria-pressed={kontrol.acik} title={`${belirtili} göster / gizle (⌘⌥0)`} onClick={kontrol.degistir}>
      <Ikon ad="sidebarR" />
      {etiketli ? <span className="yan-dugme-ad">{ad}</span> : null}
    </button>
  );
}

/**
 * The side panel of a record page (Asistan / Bilgiler). Wide (from 1200 px): beside the page, 300–640 px, dragged by its
 * left edge, collapsible to a 40 px strip that keeps `serit` (icon buttons that reopen it); place it as the last child of a
 * flex row. Narrow: it is not drawn beside the page; the header's `YanDugme` opens it as a right-side sheet (closed by
 * Kapat or Escape). Its state is the `kontrol` from `useYanKontrol`.
 */
export function YanPanel({ kontrol, etiket, baslik = etiket, baslikEylemi, serit, sinif, children }: { kontrol: YanKontrol; etiket: string; /** The sheet's title when narrow. */ baslik?: string; baslikEylemi?: ReactNode; serit?: ReactNode; sinif?: string; children: ReactNode }) {
  const { bolme, yanYana } = kontrol;
  const sayfada = !yanYana && kontrol.acik;
  const kapatma = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!sayfada) return;
    const once = document.activeElement;
    kapatma.current?.focus();
    return () => { if (once instanceof HTMLElement && once.isConnected) once.focus(); };
  }, [sayfada]);
  useEffect(() => {
    if (!sayfada) return undefined;
    const tus = (e: KeyboardEvent) => {
      const panel = kapatma.current?.closest<HTMLElement>('[role="dialog"]');
      if (!panel || e.defaultPrevented || panel.closest("[hidden]") || panel.querySelector('[role="dialog"], [role="menu"]')) return;
      if (e.key === "Escape") { e.stopPropagation(); kontrol.kapat(); }
      else odagiSinirla(e, panel);
    };
    document.addEventListener("keydown", tus);
    return () => document.removeEventListener("keydown", tus);
  }, [sayfada, kontrol]);
  // wide = about half the page; the width is remembered on this device with the rest of the split (`kcd2:boyut:<ad>`)
  const genis = typeof window !== "undefined" && bolme.durum.deger >= window.innerWidth * 0.4;
  // the shell's floating top line ends where the page column ends: it reads this width and never lies over the panel
  const yerGenislik = yanYana ? bolme.etkin : 0;
  useLayoutEffect(() => {
    const kok = document.documentElement;
    if (yerGenislik > 0) kok.style.setProperty("--yan-genislik", `${yerGenislik}px`);
    else kok.style.removeProperty("--yan-genislik");
    return () => { kok.style.removeProperty("--yan-genislik"); };
  }, [yerGenislik]);
  if (!yanYana) {
    if (!kontrol.acik) return null;
    return (
      <div className={`sheet open yan-sayfa${sinif ? ` ${sinif}` : ""}`} role="dialog" aria-modal="true" aria-label={etiket}>
        <div className="sheet-h">
          <h2>{baslik}</h2>
          {baslikEylemi}
          <button type="button" className="btn ghost" ref={kapatma} onClick={kontrol.kapat}>Kapat</button>
        </div>
        <div className="yan-icerik">{children}</div>
      </div>
    );
  }
  return (
    <>
      <Ayirici bolme={bolme} etiket={`${etiket} genişliği`} yon="sag" />
      <aside className={`yan-panel${bolme.kapali ? " kapali" : ""}${sinif ? ` ${sinif}` : ""}`} aria-label={etiket} style={{ width: bolme.etkin }}>
        {bolme.kapali ? (
          <div className="yan-serit">
            <button type="button" className="btn ghost icon sm" aria-label={`${etiket} panelini aç`} onClick={bolme.degistir}>«</button>
            {serit}
          </div>
        ) : (
          <>
            {/* the header: the title at the left; at the right, on one centre line with 8 px gaps: what the page adds, widen, close */}
            <div className="yan-kafa">
              <h3 className="yan-kafa-baslik" title={baslik}>{baslik}</h3>
              <div className="yan-kafa-eylem">
                {baslikEylemi}
                <button type="button" className="btn ghost icon yan-genislet" aria-label={genis ? `${etiket} panelini eski genişliğe getir` : `${etiket} panelini genişlet`} aria-pressed={genis} title={genis ? "Eski genişliğe dön" : "Sayfanın yarısına kadar genişlet"} onClick={() => bolme.koy({ deger: genis ? bolme.ayar.varsayilan : Math.min(bolme.ayar.max, Math.round(window.innerWidth / 2)), kapali: false })}><Ikon ad={genis ? "daralt" : "genislet"} /></button>
                <button type="button" className="btn ghost icon yan-kapat" aria-label={`${etiket} panelini daralt`} title="Paneli kapat" onClick={bolme.degistir}><Ikon ad="kapat" /></button>
              </div>
            </div>
            <div className="yan-icerik">{children}</div>
          </>
        )}
      </aside>
    </>
  );
}
