import { useState } from "react";
import type { OtomatikGrupSonucu } from "../../../alan/eslesmemis";
import { Ikon } from "../../app/Ikon";
import { Kapsul, ListeKarti, ListeSatiri } from "../../ds";
import { kayitAdedi } from "./kayitAdedi";
import { SatirKaynagi } from "./SatirKaynagi";
import { SatirTablosu } from "./SatirTablosu";
import { tutarMetni, yilAraligi } from "./eslesmemisMetin";

export type OtoTur = "tahsilat" | "masraf" | "anlasma" | "dosya";
export interface OtoGrupSatiri {
  tur: OtoTur;
  g: OtomatikGrupSonucu;
}

const TUR_ADI: Readonly<Record<OtoTur, string>> = { tahsilat: "Tahsilat", masraf: "Masraf", anlasma: "Anlaşma", dosya: "Dosya" };

function OtoGrup({ s, turGoster, yazabilir, mesgul, onDogru, onYanlis }: { s: OtoGrupSatiri; turGoster: boolean; yazabilir: boolean; mesgul: boolean; onDogru: (s: OtoGrupSatiri) => void; onYanlis: (s: OtoGrupSatiri) => void }) {
  const [satirlar, setSatirlar] = useState(false);
  const { g } = s;
  const ilk = g.satirlar.find((x) => x.not || x.yer);
  return (
    <ListeSatiri
      sinif="es-grup"
      ton="yaprak"
      baslik={<strong>{`${g.etiket === "" ? "(adsız)" : g.etiket} → ${g.muvekkilAdi === "" ? g.muvekkilNo : g.muvekkilAdi}`}</strong>}
      alt={[g.muvekkilNo, tutarMetni(g.toplam), kayitAdedi(g.satir, s.tur), g.yillar.length > 0 ? yilAraligi(g.yillar) : ""].filter((m) => m !== "").join(" · ")}
      sag={<Kapsul ton="yaprak" baslik={`Neden: ${g.neden}`}>{turGoster ? TUR_ADI[s.tur] : "Neden"}: {g.neden}</Kapsul>}
      eylemler={
        <>
          <span className="es-eylem">
            {yazabilir ? (
              <>
                <button type="button" className="btn primary es-btn" disabled={mesgul} title="Müvekkil numarasını kayda yazar" onClick={() => onDogru(s)}>Doğru</button>
                <button type="button" className="btn es-btn" disabled={mesgul} title="Kayıtlar Eşleşmemiş listesine döner; bir daha otomatik bağlanmaz" onClick={() => onYanlis(s)}>Yanlış — ayır</button>
              </>
            ) : null}
            <button type="button" className="btn ghost es-btn es-ok" aria-expanded={satirlar} aria-label={satirlar ? "Kayıtları gizle" : "Kayıtları göster"} title={satirlar ? "Kayıtları gizle" : "Kayıtları göster"} onClick={() => setSatirlar(!satirlar)}><Ikon ad={satirlar ? "chevD" : "chevR"} /></button>
          </span>
          {ilk && !satirlar ? <SatirKaynagi s={ilk} tamSatir /> : null}
          {satirlar ? <SatirTablosu ad="otomatik" etiket={`${g.etiket} kayıtları`} satirlar={g.satirlar} /> : null}
        </>
      }
    />
  );
}

/**
 * The groups the program tied by itself, for a person to look at: the typed name, the müvekkil it went to, the reason, the count and the
 * total, "Kayıtta yazan". "Doğru" writes the müvekkil number (an ordinary tie); "Yanlış — ayır" sends the group back to Eşleşmemiş for good.
 * A reader sees the list and no buttons.
 */
export function OtomatikListe({ gruplar, tekTur, yazabilir, mesgul, onDogru, onYanlis, onHepsi }: { gruplar: readonly OtoGrupSatiri[]; tekTur: boolean; yazabilir: boolean; mesgul: boolean; onDogru: (s: OtoGrupSatiri) => void; onYanlis: (s: OtoGrupSatiri) => void; onHepsi: () => void }) {
  return (
    <div className="es-oto">
      <p className="small muted">Program bu kayıtları, yazılan ad tek bir müvekkile uyduğu için kendisi bağladı; ofisin kayıtlarına bir şey yazmadı. Doğruysa “Doğru” müvekkil numarasını kayda yazar; yanlışsa “Yanlış — ayır” kayıtları Eşleşmemiş listesine geri koyar ve bir daha otomatik bağlamaz.</p>
      {yazabilir && gruplar.length > 0 ? <p className="es-oto-ust"><button type="button" className="btn es-btn" disabled={mesgul} onClick={onHepsi}>Hepsini doğrula</button></p> : null}
      {gruplar.length === 0 ? <p role="status" className="small">Otomatik bağlanan kayıt yok.</p> : <ListeKarti etiket="Otomatik bağlanan gruplar">{gruplar.map((s) => <OtoGrup key={`${s.tur}|${s.g.etiket}`} s={s} turGoster={!tekTur} yazabilir={yazabilir} mesgul={mesgul} onDogru={onDogru} onYanlis={onYanlis} />)}</ListeKarti>}
    </div>
  );
}
