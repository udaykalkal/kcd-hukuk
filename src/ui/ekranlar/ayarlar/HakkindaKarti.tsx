import { useState } from "react";
import { gunMetni } from "../../../cekirdek/tarih";
import { Kart, Pencere } from "../../ds";
import { SURUM_NOTLARI } from "./surumNotlari";

const ANAHTAR = "kcd2:yenilik";

function gorulen(): string {
  try {
    return localStorage.getItem(ANAHTAR) ?? "";
  } catch {
    return "";
  }
}

/**
 * "Hakkında" (Ayarlar › Veri ve bakım): the version, its day and the release notes. After a release the card first says
 * what is new ("Yenilikler"), once on each device: "Gördüm" puts it away until the next one.
 */
export function HakkindaKarti() {
  const son = SURUM_NOTLARI[0]!;
  const kimlik = `${son.surum} ${son.tarih}`;
  const [yeni, setYeni] = useState(() => gorulen() !== kimlik);
  const [acik, setAcik] = useState(false);
  function gordum() {
    try {
      localStorage.setItem(ANAHTAR, kimlik);
    } catch {
      /* put away for this visit only */
    }
    setYeni(false);
  }
  return (
    <Kart
      baslik="Hakkında"
      aciklama="KCD Hukuk, büronun dosya ve iş takibi programı."
      durum={`Sürüm ${son.surum} · ${gunMetni(son.tarih)}`}
      dugmeler={<button type="button" className="btn" onClick={() => setAcik(true)}>Sürüm notları</button>}
    >
      {yeni ? (
        <div role="group" aria-label="Yenilikler" className="yenilik">
          <h4 className="small"><b>Yenilikler</b></h4>
          <ul className="small yenilik-liste">{son.maddeler.map((m) => <li key={m}>{m}</li>)}</ul>
          <div className="btn-row"><button type="button" className="btn sm" onClick={gordum}>Gördüm</button></div>
        </div>
      ) : null}
      {acik ? (
        <Pencere baslik="Sürüm notları" boyut="M" onKapat={() => setAcik(false)}>
          {SURUM_NOTLARI.map((s) => (
            <section key={`${s.surum} ${s.tarih}`}>
              <h4 className="small"><b>{s.surum} · {gunMetni(s.tarih)}</b></h4>
              <ul className="small yenilik-liste">{s.maddeler.map((m) => <li key={m}>{m}</li>)}</ul>
            </section>
          ))}
        </Pencere>
      ) : null}
    </Kart>
  );
}
