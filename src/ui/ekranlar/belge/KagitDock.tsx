import type { ReactNode } from "react";
import { Ikon } from "../../app/Ikon";

/** The bar under the paper that holds the Agent's card for one paragraph (and what the document window adds to it). */
export function KagitDock({ dockAcik, setDockAcik, kart, ek }: { dockAcik: boolean; setDockAcik: (f: boolean | ((a: boolean) => boolean)) => void; kart: ReactNode; ek: ReactNode }) {
  return (
        <div
          className="bw-dock"
          data-acik={dockAcik ? "acik" : "kapali"}
          onKeyDown={(e) => {
            if (e.key === "Escape" && dockAcik) { e.stopPropagation(); setDockAcik(false); }
          }}
        >
          <div className="bw-dock-bas">
            <span className="bw-dock-tut" aria-hidden="true" />
            <button type="button" className="btn ghost sm bw-dock-dugme" aria-expanded={dockAcik} aria-label={dockAcik ? "Agent bölümünü kapat" : "Agent bölümünü aç"} onMouseDown={(e) => e.preventDefault()} onClick={() => setDockAcik((a) => !a)}>
              <Ikon ad="spark" sm /><span>Agent</span>
            </button>
            {dockAcik ? <button type="button" className="btn ghost icon sm bw-dock-x" aria-label="Kapat" onClick={() => setDockAcik(false)}>×</button> : null}
          </div>
          <div className="bw-dock-ic">
            {kart}
      {ek}
          </div>
        </div>
  );
}
