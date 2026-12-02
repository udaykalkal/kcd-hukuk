import { useId, useState, type ReactNode } from "react";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { YoneticiIsareti } from "../../ds/Liste";

/**
 * "Gelişmiş": the one closed line at the foot of a settings page (administrator only; the caller does not draw it for anybody else).
 * It holds the rarely used tools, all still working; the page opens calm and the lawyer opens the line when a tool is needed.
 */
export function Gelismis({ ozet, ikon = "table", children }: { /** One grey sentence: what is inside. */ ozet: string; ikon?: IkonAd; children: ReactNode }) {
  const [acik, setAcik] = useState(false);
  const kimlik = useId();
  return (
    <section className="card ayar-gelismis" aria-label="Gelişmiş">
      <button type="button" className="ayar-gelismis-baslik" aria-expanded={acik} aria-controls={kimlik} onClick={() => setAcik(!acik)}>
        <Ikon ad={ikon} />
        <b>Gelişmiş</b>
        <YoneticiIsareti />
        <span className="small muted ayar-gelismis-ozet">{ozet}</span>
        <Ikon ad={acik ? "chevD" : "chevR"} />
      </button>
      <div id={kimlik} className="ayar-gelismis-govde" hidden={!acik}>{acik ? children : null}</div>
    </section>
  );
}
