import { paletRengi } from "../../gorunum/ozelRenk";
import { OzelRenk } from "./OzelRenk";
import { Kapsul, Kart } from "../../ds";
import { PALETLER, type Tercih } from "./tercih";

/** "Görünüm" (Ayarlar › Ben): the colour family of the app. */
export function GorunumKarti({ tercih, onTercih, altta }: { tercih: Tercih; onTercih: (t: Tercih) => void; altta?: boolean }) {
  return (
    <Kart altta={altta} baslik="Görünüm" aciklama="Uygulamanın renk ailesi. Pudra pembe tonlarındadır; diğerleri Apple'ın sistem renklerinden kurulur. Açık, koyu ve sistem ayarı yukarıdaki Tema'dan gelir.">
      <div className="palet-sec" role="group" aria-label="Görünüm">
        {PALETLER.map((p) => (
          <button key={p.id} type="button" data-palet={p.id} aria-pressed={!tercih.ozelRenk && tercih.palet === p.id} onClick={() => onTercih({ ...tercih, palet: p.id, ozelRenk:"" })}>
            <span className="palet-onizle" aria-hidden="true">
              <span className="rayi" />
              <span className="cizgiler"><span /><span /><span /></span>
            </span>
            <span className="palet-ad">
              <span className="ad">{p.ad}</span>
              {!tercih.ozelRenk && tercih.palet === p.id ? <Kapsul ton="accent">Seçili</Kapsul> : null}
            </span>
            <span className="noktalar" aria-hidden="true">
              {(["deniz", "kiremit", "kum", "gok", "gul"] as const).map((t) => (
                <span key={t} className="nokta" style={{ background: `var(--ton-${t}-fill)` }} />
              ))}
            </span>
          </button>
        ))}
      </div>
      <OzelRenk key={tercih.palet} applied={!!tercih.ozelRenk} value={tercih.ozelRenk || paletRengi(tercih.palet)} save={ozelRenk=>onTercih({...tercih,ozelRenk})}/>
    </Kart>
  );
}
