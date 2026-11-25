import { useState } from "react";
import type { OtomatikGrupSonucu } from "../../../alan/eslesmemis";
import { Ikon } from "../../app/Ikon";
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
  const not = g.satirlar.find((x) => x.not)?.not;
  return (
    <li className="es-grup" aria-label={`${g.etiket} → ${g.muvekkilAdi}`}>
      <div className="es-ust">
        <strong className="es-ad">{g.etiket === "" ? "(adsız)" : g.etiket} → {g.muvekkilAdi === "" ? g.muvekkilNo : g.muvekkilAdi} <span className="small muted">({g.muvekkilNo})</span></strong>
        <span className="es-sag"><span className="es-tutar">{tutarMetni(g.toplam)}</span><span className="small muted">{g.satir} satır{g.yillar.length > 0 ? ` · ${yilAraligi(g.yillar)}` : ""}</span></span>
      </div>
      <div className="es-alt">
        <span className="chip accent" aria-label="Neden">{turGoster ? `${TUR_ADI[s.tur]} · ` : ""}Neden: {g.neden}</span>
        <span className="es-eylem">
          {yazabilir ? (
            <>
              <button type="button" className="btn primary es-btn" disabled={mesgul} title="Müvekkil numarasını tabloya yazar" onClick={() => onDogru(s)}>Doğru</button>
              <button type="button" className="btn es-btn" disabled={mesgul} title="Satırlar Eşleşmemiş listesine döner; bir daha otomatik bağlanmaz" onClick={() => onYanlis(s)}>Yanlış — ayır</button>
            </>
          ) : null}
          <button type="button" className="btn ghost es-btn es-ok" aria-expanded={satirlar} aria-label={satirlar ? "Satırları gizle" : "Satırları göster"} title={satirlar ? "Satırları gizle" : "Satırları göster"} onClick={() => setSatirlar(!satirlar)}><Ikon ad={satirlar ? "chevD" : "chevR"} /></button>
        </span>
      </div>
      {not && !satirlar ? <p className="small muted es-not">Tabloda yazan: {not}</p> : null}
      {satirlar ? (
        <table className="ayar-tablo es-satirlar" aria-label={`${g.etiket} satırları`}>
          <thead><tr><th scope="col">Tarih</th><th scope="col" className="sag">Tutar</th><th scope="col">Açıklama</th><th scope="col">Dosya</th></tr></thead>
          <tbody>
            {g.satirlar.map((r) => (
              <tr key={r.kayitNo}>
                <td>{r.tarih ?? ""}</td>
                <td className="sag es-tutar">{tutarMetni(r.tutar)}</td>
                <td>{r.aciklama ?? ""}{r.not ? <div className="small muted es-not">Tabloda yazan: {r.not}</div> : null}</td>
                <td>{r.dosya ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </li>
  );
}

/**
 * The groups the program tied by itself, for a person to look at: the typed name, the müvekkil it went to, the reason, the count and the
 * total, "Tabloda yazan". "Doğru" writes the müvekkil number (an ordinary tie); "Yanlış — ayır" sends the group back to Eşleşmemiş for good.
 * A reader sees the list and no buttons.
 */
export function OtomatikListe({ gruplar, tekTur, yazabilir, mesgul, onDogru, onYanlis, onHepsi }: { gruplar: readonly OtoGrupSatiri[]; tekTur: boolean; yazabilir: boolean; mesgul: boolean; onDogru: (s: OtoGrupSatiri) => void; onYanlis: (s: OtoGrupSatiri) => void; onHepsi: () => void }) {
  return (
    <div className="es-oto">
      <p className="small muted">Program bu satırları, yazılan ad tek bir müvekkile uyduğu için kendisi bağladı; tabloya bir şey yazmadı. Doğruysa “Doğru” müvekkil numarasını tabloya yazar; yanlışsa “Yanlış — ayır” satırları Eşleşmemiş listesine geri koyar ve bir daha otomatik bağlamaz.</p>
      {yazabilir && gruplar.length > 0 ? <p className="es-oto-ust"><button type="button" className="btn es-btn" disabled={mesgul} onClick={onHepsi}>Hepsini doğrula</button></p> : null}
      {gruplar.length === 0 ? <p role="status" className="small">Otomatik bağlanan satır yok.</p> : <ul className="es-liste" aria-label="Otomatik bağlanan gruplar">{gruplar.map((s) => <OtoGrup key={`${s.tur}|${s.g.etiket}`} s={s} turGoster={!tekTur} yazabilir={yazabilir} mesgul={mesgul} onDogru={onDogru} onYanlis={onYanlis} />)}</ul>}
    </div>
  );
}
