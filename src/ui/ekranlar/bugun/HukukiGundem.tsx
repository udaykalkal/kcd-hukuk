import { Bekle } from "../../ds";
import { useState } from "react";
import { maddeBaglantisi, type GazeteMadde } from "../../../servis/gazete";
import { Ikon } from "../../app/Ikon";
import { GUNDEM_BOS } from "../hukuk/gundem14";
import { gazeteGrupla } from "./gazeteGruplari";

const trGun = (iso: string): string => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");

export interface GundemGunu {
  gun: string;
  maddeler: GazeteMadde[];
}

/**
 * Hukuki gündem as ONE closed line at the foot of Bugün (release 2.21): the icon, the name and the first titles; a press opens
 * the day-by-day list (today and the last 14 days, only what concerns the office), a second press closes it. It never takes
 * room from the working area and remembers nothing.
 */
export function HukukiGundem({ faz, metin, gunler }: { faz: "okunuyor" | "hata" | "hazir"; metin: string; gunler: readonly GundemGunu[] }) {
  const [acik, setAcik] = useState(false);
  const [grupAcik, setGrupAcik] = useState<ReadonlySet<string>>(new Set());
  const tum = gunler.flatMap((g) => g.maddeler);
  const ozet = faz === "okunuyor" ? "Okunuyor…" : faz === "hata" ? metin : tum.length === 0 ? GUNDEM_BOS : `${tum.length} yeni: ${tum.slice(0, 2).map((m) => m.baslik).join(", ")}`;
  return (
    <aside className="gd" aria-label="Hukuki gündem">
      <button type="button" className="gd-satir" aria-expanded={acik} onClick={() => setAcik((a) => !a)}>
        <span className="gd-ikon" aria-hidden="true"><Ikon ad="gundem" /></span>
        <span className="gd-ad">Hukuki gündem</span>
        <span className="gd-ozet">{ozet}</span>
        <span className={`gd-ok${acik ? " acik" : ""}`} aria-hidden="true"><Ikon ad="chevD" /></span>
      </button>
      {acik ? (
        <div className="gd-ic">
          <Bekle mesgul={faz === "okunuyor"} sinif="small muted" metin="Okunuyor…" />
          {faz === "hata" ? <p className="small muted" role="status">{metin}</p> : null}
          {faz === "hazir" && gunler.length === 0 ? <p className="small muted">{GUNDEM_BOS}</p> : null}
          {gunler.map((gunluk) => (
            <ul className="bg-gl" key={gunluk.gun} aria-label={`Resmî Gazete ${trGun(gunluk.gun)}`}>
              <li className="bg-gun small muted">{trGun(gunluk.gun)}</li>
              {gazeteGrupla(gunluk.maddeler).map((o) => {
                const satir = (m: GazeteMadde) => {
                  const adres = maddeBaglantisi(m);
                  const ic = (
                    <>
                      <span className="bg-gtur">{m.bolum === "Yargı" ? "Yargı" : m.tur}</span>
                      <span className="bg-gbas">{m.baslik}</span>
                    </>
                  );
                  return (
                    <li key={m.id}>
                      {adres ? (
                        <a className="bg-gba" href={adres} target="_blank" rel="noopener noreferrer" aria-label={`${m.baslik} (yeni sekmede açılır)`}>
                          <span className="bg-gic">{ic}</span>
                          <span className="bg-dis" aria-hidden="true"><Ikon ad="disBaglanti" sm /></span>
                        </a>
                      ) : ic}
                    </li>
                  );
                };
                if (o.tur === "madde") return satir(o.madde);
                const g = grupAcik.has(o.kimlik);
                return (
                  <li key={`g-${o.kimlik}`} className="bg-grup">
                    <button type="button" className="btn ghost bg-grup-dugme" aria-expanded={g} onClick={() => setGrupAcik((a) => { const y = new Set(a); if (y.has(o.kimlik)) y.delete(o.kimlik); else y.add(o.kimlik); return y; })}>
                      <span className="bg-gic"><span className="bg-gtur">Yargı</span><span className="bg-gbas">{o.ad} · {o.sayi} karar</span></span>
                      <span className={`bg-dis${g ? " acik" : ""}`} aria-hidden="true"><Ikon ad="chevD" sm /></span>
                    </button>
                    {g ? <ul className="bg-gl bg-grup-ic">{o.maddeler.map(satir)}</ul> : null}
                  </li>
                );
              })}
            </ul>
          ))}
          <a className="btn link" href="#hukuk">Tümü</a>
        </div>
      ) : null}
    </aside>
  );
}
