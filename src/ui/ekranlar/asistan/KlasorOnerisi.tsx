import { useState } from "react";
import type { OnerilenBelge } from "../../../alan/asistan/sorgular";
import { Ikon } from "../../app/Ikon";
import { tarihMetni } from "../belge/BelgeSecici";

/**
 * "Dosya klasöründen N belge okunacak ▾": the folder's documents the job proposes to read, in the order of their weight, each
 * with a tick. Nothing has been fetched; what is ticked when Send is pressed is what is read. "Hiçbiri" leaves only the file's own
 * record to the model.
 */
export function KlasorOnerisi({ belgeler, secili, onDegis, kapali, acik: baslangicAcik = false, listelenmeyen = 0, kalan = 0 }: { acik?: boolean; /** Sub-folders of the case folder that were not looked into. */ listelenmeyen?: number; /** Readable non-template documents left out by the limit (2.35 Y1). */ kalan?: number; belgeler: readonly OnerilenBelge[]; secili: ReadonlySet<string>; onDegis: (s: ReadonlySet<string>) => void; kapali: boolean }) {
  const [acik, setAcik] = useState(baslangicAcik);
  const say = belgeler.filter((b) => secili.has(b.id)).length;
  const baslik = say > 0 ? `Dosya klasöründen ${say} belge okunacak` : "Yalnız kayıt bilgilerine bakılacak";
  return (
    <div className="bst-oneri">
      {baslangicAcik ? null : (
        <button type="button" className="btn ghost sm bst-oneri-baslik" aria-expanded={acik} onClick={() => setAcik(!acik)}>
          {!acik && kalan > 0 ? `${baslik} · ${kalan} belge daha var` : baslik} <Ikon ad={acik ? "chevD" : "chevR"} sm />
        </button>
      )}
      {acik ? (
        <div className="bst-oneri-liste">
          <ul>
            {belgeler.map((b) => (
              <li key={b.id}>
                <label>
                  <input type="checkbox" checked={secili.has(b.id)} disabled={kapali} onChange={(e) => { const y = new Set(secili); if (e.target.checked) y.add(b.id); else y.delete(b.id); onDegis(y); }} />
                  <span>{b.ad}</span>
                  {b.tarih ? <span className="bst-oneri-tarih">{tarihMetni(b.tarih)}</span> : null}
                </label>
              </li>
            ))}
          </ul>
          {kalan > 0 ? <p className="as2-eksik">Klasörde {kalan} belge daha var. Gerekirse ＋ ile ekleyin.</p> : null}
          {listelenmeyen > 0 ? <p className="as2-eksik">{listelenmeyen} alt klasöre bakılamadı. Oradaki bir belgeyi ＋ ile kendiniz seçebilirsiniz.</p> : null}
          <div className="bst-oneri-alt">
            <button type="button" className="btn ghost sm" disabled={kapali} onClick={() => onDegis(new Set(belgeler.map((b) => b.id)))}>Tümünü seç</button>
            <button type="button" className="btn ghost sm" disabled={kapali} onClick={() => onDegis(new Set())}>Hiçbiri — yalnız kayıt bilgileri</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
