import { useState } from "react";
import { paletRengi } from "../../gorunum/ozelRenk";
import { OzelRenk } from "./OzelRenk";
import { Kart } from "../../ds";
import { PALETLER, type Tercih } from "./tercih";

/** "Renk" (Ayarlar › Ben): six round dots, one per look; the chosen one is ringed and its name is the line's sentence. */
export function GorunumKarti({ tercih, onTercih, altta }: { tercih: Tercih; onTercih: (t: Tercih) => void; altta?: boolean }) {
  const [ozelAcik, setOzelAcik] = useState(Boolean(tercih.ozelRenk));
  const secili = PALETLER.find((p) => p.id === tercih.palet);
  return (
    <Kart altta={altta} baslik="Renk" etiket="Görünüm" aciklama={tercih.ozelRenk ? "Özel renk" : (secili?.ad ?? "")}>
      <div>
        <div className="palet-noktalar" role="group" aria-label="Görünüm">
          {PALETLER.map((p) => (
            <button key={p.id} type="button" data-palet={p.id} style={{ ["--nokta-renk" as string]: "var(--accent-fill)" }} aria-label={p.ad} title={p.ad} aria-pressed={!tercih.ozelRenk && tercih.palet === p.id} onClick={() => onTercih({ ...tercih, palet: p.id, ozelRenk: "" })} />
          ))}
        </div>
        <div className="palet-ozel">
          {ozelAcik ? <OzelRenk key={tercih.palet} applied={!!tercih.ozelRenk} value={tercih.ozelRenk || paletRengi(tercih.palet)} save={(ozelRenk) => onTercih({ ...tercih, ozelRenk })} /> : <button type="button" className="btn link" onClick={() => setOzelAcik(true)}>Özel renk…</button>}
        </div>
      </div>
    </Kart>
  );
}
