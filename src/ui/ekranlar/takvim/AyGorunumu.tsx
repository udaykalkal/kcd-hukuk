import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ayIzgarasi, gunAdi, gunEkle, gunMetni, haftaSirasi } from "../../../alan/takvim/sorgular";
import { TUR_ADI, TUR_SIRASI, type TakvimOgesi } from "../../../alan/takvim/sorgular";
import { ListeKarti } from "../../ds";
import { OgeDugmesi, OgeSatiri } from "./TakvimOge";

const HAFTA_BASLIKLARI = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"] as const;
/** On a phone the weekday names are two letters, as on the iPhone calendar. */
const HAFTA_KISA = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"] as const;
/** "25 Kasım": the year is in the title above. */
const gunKisa = (iso: string): string => gunMetni(iso).replace(/\s\d{4}$/, "");
/** Entries drawn in a cell before "+N". */
const SIGAR = 3;
const sayi = (iso: string): number => Number(iso.slice(8, 10));

const ADIM: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

export function AyGorunumu({ t, ogeler, uyarilar, bugunIso, dar, onAc, onGun, onYeni, onGit }: {
  /** A day of the shown month. */
  t: string;
  ogeler: readonly TakvimOgesi[];
  uyarilar: ReadonlyMap<string, string[]>;
  bugunIso: string;
  dar: boolean;
  onAc: (o: TakvimOgesi) => void;
  /** The day's own pop-up (a day with no entries asks for a new one instead). */
  onGun: (gun: string, ogeler: TakvimOgesi[]) => void;
  /** Add something on this day. */
  onYeni: (gun: string) => void;
  /** Move the screen to a day outside the shown month. */
  onGit: (gun: string) => void;
}) {
  const izgara = ayIzgarasi(t);
  const [odak, setOdak] = useState(t);
  const klavye = useRef(false);
  const kutu = useRef<HTMLDivElement>(null);
  // the screen moved to another day (arrows of the header, "Bugün"): the cursor follows
  useEffect(() => setOdak(t), [t]);
  useEffect(() => {
    if (!klavye.current) return;
    klavye.current = false;
    kutu.current?.querySelector<HTMLElement>(`[data-gun="${odak}"]`)?.focus();
  }, [odak, t]);
  const gunun = (g: string) => ogeler.filter((o) => o.gun === g);

  function tus(e: KeyboardEvent) {
    const adim = ADIM[e.key];
    if (adim === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const yeni = gunEkle(odak, adim);
    klavye.current = true;
    setOdak(yeni);
    if (yeni.slice(0, 7) !== t.slice(0, 7)) onGit(yeni);
  }

  const secili = odak.slice(0, 7) === t.slice(0, 7) ? odak : t;
  return (
    <>
      <div ref={kutu} className={`tkv-ay${dar ? " tkv-dar" : ""}`} role="grid" aria-label="Ay" onKeyDown={tus}>
        <div className="tkv-ay-bas" role="row">
          {(dar ? HAFTA_KISA : HAFTA_BASLIKLARI).map((a) => <span key={a} role="columnheader">{a}</span>)}
        </div>
        <div className="tkv-ay-izgara">
          {izgara.map(({ gun, buAy }) => {
            const liste = gunun(gun);
            const sinif = `tkv-ay-hucre${buAy ? "" : " tkv-disari"}${gun === bugunIso ? " tkv-bugun" : ""}${haftaSirasi(gun) >= 5 ? " tkv-hs" : ""}${dar && gun === secili ? " tkv-secili" : ""}`;
            const etiket = `${gunAdi(gun)} ${gunMetni(gun)}, ${liste.length === 0 ? "kayıt yok" : `${liste.length} kayıt`}`;
            if (dar) {
              return (
                <div key={gun} role="gridcell" className={sinif}>
                  <button type="button" className="tkv-ay-dugme" data-gun={gun} tabIndex={gun === odak ? 0 : -1} aria-label={etiket} aria-pressed={gun === secili} onClick={() => { setOdak(gun); if (!buAy) onGit(gun); }}>
                    <span className="tkv-ay-no num">{sayi(gun)}</span>
                    <span className="tkv-noktalar" aria-hidden="true">
                      {liste.slice(0, 3).map((o) => <span key={o.id} className={`tkv-nokta tkv-t-${o.tur}`} />)}
                    </span>
                  </button>
                </div>
              );
            }
            return (
              <div key={gun} role="gridcell" className={sinif} onClick={(e) => { if (!(e.target as HTMLElement).closest("button")) onYeni(gun); }}>
                <button type="button" className="tkv-ay-no-dugme num" data-gun={gun} tabIndex={gun === odak ? 0 : -1} aria-label={etiket} onClick={() => (liste.length > 0 ? onGun(gun, liste) : onYeni(gun))}>{sayi(gun)}</button>
                {liste.slice(0, SIGAR).map((o) => <OgeDugmesi key={o.id} oge={o} uyarilar={uyarilar.get(o.id) ?? []} onAc={onAc} kisa />)}
                {liste.length > SIGAR ? <button type="button" className="tkv-daha" aria-label={`${gunMetni(gun)}: ${liste.length - SIGAR} kayıt daha`} onClick={() => onGun(gun, liste)}>+{liste.length - SIGAR}</button> : null}
              </div>
            );
          })}
        </div>
      </div>
      {dar ? (
        <>
          <ListeKarti sinif="tkv-secili-gun" etiket={`${gunAdi(secili)} ${gunMetni(secili)}`} baslik={gunAdi(secili)} bilgi={<span className="num">{gunKisa(secili)}</span>}>
            {gunun(secili).length === 0 ? <li className="tkv-bos-satir small faint">Bu günde kayıt yok.</li> : gunun(secili).map((o) => <OgeSatiri key={o.id} oge={o} uyarilar={uyarilar.get(o.id) ?? []} onAc={onAc} />)}
          </ListeKarti>
          <button type="button" className="tkv-yeni-gun" onClick={() => onYeni(secili)}>Bu güne ekle</button>
        </>
      ) : null}
      <ul className="tkv-aciklama" aria-label="Renklerin anlamı">
        {TUR_SIRASI.map((tur) => <li key={tur} className={`tkv-t-${tur}`}><span className="tkv-nokta" />{TUR_ADI[tur]}</li>)}
      </ul>
    </>
  );
}
