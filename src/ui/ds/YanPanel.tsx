import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { Ayirici, useBolme } from "./Ayirici";

const AYAR = { varsayilan: 360, min: 300, max: 640, seritBoy: 40 } as const;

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

/**
 * The side panel of a record page (Agent / Bilgiler). Wide (from 1200 px): beside the page, 300–640 px, dragged by its
 * left edge, collapsible to a 40 px strip that keeps `serit` (icon buttons that reopen it); place it as the last child of a
 * flex row; the size is kept per device under `kcd2:boyut:<ad>`. Narrow: it is not drawn beside the page; the page puts a
 * button in its header and the panel opens from it as a right-side sheet (`acik`, closed by `onKapat` or Escape).
 */
export function YanPanel({ ad, etiket, baslik = etiket, serit, sinif, acik = false, onKapat, children }: { ad: string; etiket: string; /** The sheet's title when narrow. */ baslik?: string; serit?: ReactNode; sinif?: string; /** Narrow only: the sheet is open. */ acik?: boolean; onKapat?: () => void; children: ReactNode }) {
  const bolme = useBolme(ad, AYAR);
  const yanYana = useYanYana();
  const sayfada = !yanYana && acik;
  useEffect(() => {
    if (!sayfada) return undefined;
    const tus = (e: KeyboardEvent) => {
      if (e.key === "Escape") onKapat?.();
    };
    document.addEventListener("keydown", tus);
    return () => document.removeEventListener("keydown", tus);
  }, [sayfada, onKapat]);
  if (!yanYana) {
    if (!acik) return null;
    return (
      <div className={`sheet open yan-sayfa${sinif ? ` ${sinif}` : ""}`} role="dialog" aria-label={etiket}>
        <div className="sheet-h">
          <h2>{baslik}</h2>
          <button type="button" className="btn ghost" onClick={() => onKapat?.()}>Kapat</button>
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
            <button type="button" className="btn ghost icon sm yan-kapat" aria-label={`${etiket} panelini daralt`} onClick={bolme.degistir}>»</button>
            <div className="yan-icerik">{children}</div>
          </>
        )}
      </aside>
    </>
  );
}
