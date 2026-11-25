import type { ReactNode } from "react";
import { Ayirici, useBolme } from "./Ayirici";

const AYAR = { varsayilan: 360, min: 300, max: 640, seritBoy: 40 } as const;

/**
 * The side panel of a record page (Agent / Bilgiler): 300–640 px, dragged by its left edge, collapsible to a 40 px strip
 * that keeps `serit` (icon buttons that reopen it). Place it as the last child of a flex row; the size is kept per
 * device under `kcd2:boyut:<ad>`. Under 900 px the page itself decides (the divider is hidden by css).
 */
export function YanPanel({ ad, etiket, serit, sinif, children }: { ad: string; etiket: string; serit?: ReactNode; sinif?: string; children: ReactNode }) {
  const bolme = useBolme(ad, AYAR);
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
