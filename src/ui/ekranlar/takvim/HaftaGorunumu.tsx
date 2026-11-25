import type { CSSProperties } from "react";
import { yerelAn } from "../../../alan/durusma/sorgular";
import { gunAdi, gunMetni } from "../../../alan/takvim/sorgular";
import type { TakvimOgesi } from "../../../alan/takvim/sorgular";
import { gunYerlesimi, saatAraligi } from "../../../alan/takvim/sorgular";
import { OgeDugmesi } from "./TakvimOge";

interface Ortak {
  gunler: readonly string[];
  ogeler: readonly TakvimOgesi[];
  uyarilar: ReadonlyMap<string, string[]>;
  bugunIso: string;
  simdi: Date;
  onAc: (o: TakvimOgesi) => void;
}

const sayi = (iso: string): number => Number(iso.slice(8, 10));
const haftaSonu = (iso: string): boolean => [0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());

/** The week on a wide screen: a strip for what has no hour (süre, görev), under it the hours 08–19 with the timed entries where they belong. */
export function HaftaGorunumu({ gunler, ogeler, uyarilar, bugunIso, simdi, onAc }: Ortak) {
  const { bas, son } = saatAraligi(ogeler);
  const saatler = Array.from({ length: son - bas }, (_, i) => bas + i);
  const gunOgeleri = (g: string) => ogeler.filter((o) => o.gun === g);
  const an = yerelAn(simdi);
  const simdiDk = Number(an.slice(11, 13)) * 60 + Number(an.slice(14, 16));
  const cizgi = simdiDk >= bas * 60 && simdiDk < son * 60 ? (simdiDk - bas * 60) / 60 : null;
  return (
    <div className="tkv-hafta" role="grid" aria-label="Hafta" style={{ "--tkv-saat-sayisi": saatler.length } as CSSProperties}>
      <div className="tkv-satir tkv-bas" role="row">
        <span className="tkv-kose" />
        {gunler.map((g) => (
          <div key={g} role="columnheader" className={`tkv-gun-b${g === bugunIso ? " tkv-bugun" : ""}${haftaSonu(g) ? " tkv-hs" : ""}`} aria-label={`${gunAdi(g)} ${gunMetni(g)}`}>
            <span className="tkv-gun-ad">{gunAdi(g).slice(0, 3)}</span>
            <span className="tkv-gun-no num">{sayi(g)}</span>
          </div>
        ))}
      </div>
      <div className="tkv-satir tkv-gunboyu" role="row">
        <span className="tkv-kose small faint">Gün boyu</span>
        {gunler.map((g) => (
          <div key={g} role="gridcell" className={`tkv-hucre${g === bugunIso ? " tkv-bugun" : ""}${haftaSonu(g) ? " tkv-hs" : ""}`}>
            {gunOgeleri(g).filter((o) => o.saat === undefined).map((o) => <OgeDugmesi key={o.id} oge={o} uyarilar={uyarilar.get(o.id) ?? []} onAc={onAc} ikinci={false} />)}
          </div>
        ))}
      </div>
      <div className="tkv-satir tkv-saatler" role="row">
        <div className="tkv-kose tkv-saat-etiketleri" aria-hidden="true">
          {saatler.map((h) => <span key={h}>{String(h).padStart(2, "0")}:00</span>)}
        </div>
        {gunler.map((g) => (
          <div key={g} role="gridcell" className={`tkv-sutun${g === bugunIso ? " tkv-bugun" : ""}${haftaSonu(g) ? " tkv-hs" : ""}`}>
            {gunYerlesimi(gunOgeleri(g)).map((y) => (
              <OgeDugmesi
                key={y.oge.id}
                oge={y.oge}
                uyarilar={uyarilar.get(y.oge.id) ?? []}
                onAc={onAc}
                ikinci={y.uzunlukDk >= 60}
                sinif="tkv-yerli"
                stil={{ top: `calc(var(--tkv-hp) * ${(y.baslangicDk - bas * 60) / 60})`, height: `calc(var(--tkv-hp) * ${y.uzunlukDk / 60} - 2px)`, left: `${(y.serit / y.seritSayisi) * 100}%`, width: `${100 / y.seritSayisi}%` }}
              />
            ))}
            {g === bugunIso && cizgi !== null ? <span className="tkv-simdi" style={{ top: `calc(var(--tkv-hp) * ${cizgi})` }} role="separator" aria-label={`Şimdi ${an.slice(11, 16)}`} /> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The week on a phone: seven days one under the other, each with its entries as rows. */
export function HaftaGundemi({ gunler, ogeler, uyarilar, bugunIso, onAc }: Omit<Ortak, "simdi">) {
  return (
    <div className="tkv-gundem" aria-label="Hafta">
      {gunler.map((g) => {
        const liste = ogeler.filter((o) => o.gun === g);
        return (
          <section key={g} className={`tkv-gundem-gun${g === bugunIso ? " tkv-bugun" : ""}`} aria-label={`${gunAdi(g)} ${gunMetni(g)}`}>
            <h3>{gunAdi(g)} <span className="num">{gunMetni(g)}</span>{g === bugunIso ? <span className="chip accent">Bugün</span> : null}</h3>
            {liste.length === 0 ? <p className="small faint">—</p> : liste.map((o) => <OgeDugmesi key={o.id} oge={o} uyarilar={uyarilar.get(o.id) ?? []} onAc={onAc} />)}
          </section>
        );
      })}
    </div>
  );
}
