import { useRef, useState } from "react";
import { paletRengi } from "../../gorunum/ozelRenk";
import { OzelRenk } from "./OzelRenk";
import { Kart } from "../../ds";
import { PALETLER, type Tercih } from "./tercih";

/** "Renk" (Ayarlar › Ben): six round dots, one per look; the chosen one is ringed and its name is the line's sentence. */
export function GorunumKarti({ tercih, onTercih, altta }: { tercih: Tercih; onTercih: (t: Tercih) => void; altta?: boolean }) {
  const [ozelAcik, setOzelAcik] = useState(Boolean(tercih.ozelRenk));
  const arti = useRef<HTMLButtonElement>(null);
  const secili = PALETLER.find((p) => p.id === tercih.palet);
  return (
    <Kart altta={altta} baslik="Renk" etiket="Görünüm" aciklama={tercih.ozelRenk ? "Özel renk" : (secili?.ad ?? "")}>
      <div>
        <div className="palet-noktalar" role="group" aria-label="Görünüm">
          {PALETLER.map((p) => (
            <button key={p.id} type="button" data-palet={p.id} style={{ ["--nokta-renk" as string]: "var(--accent-fill)" }} aria-label={p.ad} title={p.ad} aria-pressed={!tercih.ozelRenk && tercih.palet === p.id} onClick={() => { setOzelAcik(false); onTercih({ ...tercih, palet: p.id, ozelRenk: "" }); }} />
          ))}
          {/* the seventh dot: "＋" opens the picker of the colour of one's own (shown ringed when that colour is the one in use) */}
          <button ref={arti} type="button" className="palet-ekle" aria-label="Özel renk" title="Özel renk" aria-pressed={Boolean(tercih.ozelRenk)} aria-expanded={ozelAcik} style={tercih.ozelRenk ? { ["--nokta-renk" as string]: tercih.ozelRenk } : undefined} onClick={() => setOzelAcik(!ozelAcik)}>{tercih.ozelRenk ? null : "＋"}</button>
        </div>
        {ozelAcik ? <div className="palet-ozel"><OzelRenk key={tercih.palet} applied={!!tercih.ozelRenk} value={tercih.ozelRenk || paletRengi(tercih.palet)} save={(ozelRenk) => onTercih({ ...tercih, ozelRenk })} onKapat={() => { setOzelAcik(false); arti.current?.focus(); }} /></div> : null}
      </div>
    </Kart>
  );
}
