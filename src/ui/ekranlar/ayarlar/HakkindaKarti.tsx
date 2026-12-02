import { useState } from "react";
import { gunMetni } from "../../../cekirdek/tarih";
import { Kart, Pencere } from "../../ds";
import { SURUM_NOTLARI } from "./surumNotlari";

/** "Sürüm notları" (Ayarlar › Veri ve bakım): one line with the newest release and its day; "Aç" lists the notes. No version line, no repeat of the newest note. */
export function HakkindaKarti({ altta }: { altta?: boolean } = {}) {
  const son = SURUM_NOTLARI[0]!;
  const [acik, setAcik] = useState(false);
  return (
    <Kart
      altta={altta}
      baslik="Sürüm notları"
      etiket="Hakkında"
      aciklama={`Son yenilik: ${son.surum} · ${gunMetni(son.tarih)}`}
      dugmeler={<button type="button" className="btn" onClick={() => setAcik(true)}>Aç</button>}
    >
      {acik ? (
        <Pencere baslik="Sürüm notları" boyut="M" onKapat={() => setAcik(false)} alt={<button type="button" className="btn" onClick={() => setAcik(false)}>Kapat</button>}>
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
