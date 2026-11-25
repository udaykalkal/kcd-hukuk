import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useSaatYuksekligi } from "../../ds";
import { yerelAn } from "../../../alan/durusma/sorgular";
import { gunAdi, gunKisaAdi, gunMetni, gunYerlesimi, saatAraligi, type TakvimOgesi } from "../../../alan/takvim/sorgular";
import { OgeDugmesi } from "./TakvimOge";

/** True for a Saturday and a Sunday. */
export const haftaSonu = (iso: string): boolean => [0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());

interface Ortak {
  gunler: readonly string[];
  ogeler: readonly TakvimOgesi[];
  uyarilar: ReadonlyMap<string, string[]>;
  bugunIso: string;
  simdi: Date;
  onAc: (o: TakvimOgesi) => void;
}
/** What the "+N" chip opens: the whole list of that day. */
type GunAc = (gun: string, ogeler: TakvimOgesi[]) => void;

const sayi = (iso: string): number => Number(iso.slice(8, 10));
const dk = (saat: string): number => Number(saat.slice(0, 2)) * 60 + Number(saat.slice(3, 5));
/** All-day entries drawn in a day's strip before "+N". */
const GUN_BOYU_SIGAR = 3;

/**
 * The week on a wide screen: a strip for what has no hour (süre, görev), under it the hours 08–19 with the timed entries
 * where they belong. The grid has its own scroll area: the day names, the strip and the hour column stay in view, and it
 * opens scrolled to 08:00, the first entry or the now-line, whichever is earliest.
 */
export function HaftaGorunumu({ gunler: tumGunler, ogeler, uyarilar, bugunIso, simdi, onAc, onGun, haftaSonuGizli, simdiyeGit }: Ortak & {
  onGun: GunAc;
  /** The person's choice: Saturday and Sunday are left out of the grid. */
  haftaSonuGizli: boolean;
  /** Counts the presses of "Bugün": each one scrolls the grid to the now-line. */
  simdiyeGit: number;
}) {
  const saat = useSaatYuksekligi();
  const gunler = haftaSonuGizli ? tumGunler.filter((g) => !haftaSonu(g)) : tumGunler;
  // the courts do not sit at the weekend: those two columns are half as wide as a day of the week
  const hsSayisi = gunler.filter(haftaSonu).length;
  const kolonlar = `52px repeat(${gunler.length - hsSayisi}, minmax(0, 1fr))${hsSayisi > 0 ? ` repeat(${hsSayisi}, minmax(0, .5fr))` : ""}`;
  const cizilen = ogeler.filter((o) => gunler.includes(o.gun));
  const { bas, son } = saatAraligi(cizilen);
  const saatler = Array.from({ length: son - bas }, (_, i) => bas + i);
  const gunOgeleri = (g: string) => cizilen.filter((o) => o.gun === g);
  const yerlesim = (g: string) => gunYerlesimi(gunOgeleri(g));
  const an = yerelAn(simdi);
  const simdiDk = Number(an.slice(11, 13)) * 60 + Number(an.slice(14, 16));
  const cizgi = simdiDk >= bas * 60 && simdiDk < son * 60 ? (simdiDk - bas * 60) / 60 : null;
  const [acilan, setAcilan] = useState<ReadonlySet<string>>(new Set());
  const kutu = useRef<HTMLDivElement>(null);
  const ust = useRef<HTMLDivElement>(null);
  const saatAlani = useRef<HTMLDivElement>(null);
  const sonTik = useRef(simdiyeGit);

  // on a new week: scroll so that the earliest of 08:00, the first entry and the now-line is at the top;
  // after "Bugün" on today's week: an hour above the now-line, so the line is in view
  const ilkGun = gunler[0] ?? "";
  const ilkOge = cizilen.reduce<number>((m, o) => (o.saat === undefined ? m : Math.min(m, dk(o.saat))), 24 * 60);
  const buHafta = gunler.includes(bugunIso);
  useLayoutEffect(() => {
    const k = kutu.current;
    const s = saatAlani.current;
    if (!k || !s) return;
    const bugunTusu = simdiyeGit !== sonTik.current;
    sonTik.current = simdiyeGit;
    const hedef = bugunTusu && buHafta ? Math.max(bas * 60, Math.min(simdiDk - 60, (son - 1) * 60)) : Math.max(bas * 60, Math.min(8 * 60, ilkOge, buHafta ? simdiDk : 24 * 60));
    const hp = parseFloat(getComputedStyle(k).getPropertyValue("--tkv-hp")) || 44;
    k.scrollTop = s.offsetTop - (ust.current?.offsetHeight ?? 0) + ((hedef - bas * 60) / 60) * hp;
    // only a different week, a different range of hours or "Bugün" moves the scroll again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ilkGun, bas, son, simdiyeGit]);

  return (
    <div ref={kutu} className="tkv-hafta" role="grid" aria-label="Hafta" tabIndex={0} onKeyDown={saat.tusla} style={{ "--tkv-hp": `${saat.px}px`, "--tkv-saat-sayisi": saatler.length, "--tkv-kolon": kolonlar } as CSSProperties}>
      <div ref={ust} className="tkv-ust">
        <div className="tkv-satir tkv-bas" role="row">
          <span className="tkv-kose" />
          {gunler.map((g) => (
            <div key={g} role="columnheader" className={`tkv-gun-b${g === bugunIso ? " tkv-bugun" : ""}${haftaSonu(g) ? " tkv-hs" : ""}`} aria-label={`${gunAdi(g)} ${gunMetni(g)}`}>
              <span className="tkv-gun-ad">{gunKisaAdi(g)}</span>
              <span className="tkv-gun-no num">{sayi(g)}</span>
            </div>
          ))}
        </div>
        <div className="tkv-satir tkv-gunboyu" role="row">
          <span className="tkv-kose small faint">Gün boyu</span>
          {gunler.map((g) => {
            const liste = gunOgeleri(g).filter((o) => o.saat === undefined);
            const hepsi = acilan.has(g) || liste.length <= GUN_BOYU_SIGAR + 0;
            const gorunen = hepsi ? liste : liste.slice(0, GUN_BOYU_SIGAR);
            return (
              <div key={g} role="gridcell" className={`tkv-hucre${g === bugunIso ? " tkv-bugun" : ""}${haftaSonu(g) ? " tkv-hs" : ""}`}>
                {gorunen.map((o) => <OgeDugmesi key={o.id} oge={o} uyarilar={uyarilar.get(o.id) ?? []} onAc={onAc} />)}
                {!hepsi ? <button type="button" className="tkv-daha" aria-label={`${gunMetni(g)}: ${liste.length - GUN_BOYU_SIGAR} kayıt daha`} onClick={() => setAcilan(new Set([...acilan, g]))}>+{liste.length - GUN_BOYU_SIGAR}</button> : null}
                {hepsi && liste.length > GUN_BOYU_SIGAR ? <button type="button" className="tkv-daha" onClick={() => setAcilan(new Set([...acilan].filter((x) => x !== g)))}>Daralt</button> : null}
              </div>
            );
          })}
        </div>
      </div>
      <div ref={saatAlani} className="tkv-satir tkv-saatler" role="row">
        <div className="tkv-kose tkv-saat-etiketleri" aria-hidden="true">
          {saatler.map((h) => <span key={h}>{String(h).padStart(2, "0")}:00</span>)}
        </div>
        {gunler.map((g) => (
          <div key={g} role="gridcell" className={`tkv-sutun${g === bugunIso ? " tkv-bugun" : ""}${haftaSonu(g) ? " tkv-hs" : ""}`}>
            {yerlesim(g).yerli.map((y) => (
              <OgeDugmesi
                key={y.oge.id}
                oge={y.oge}
                uyarilar={uyarilar.get(y.oge.id) ?? []}
                onAc={onAc}
                ikinci={y.uzunlukDk >= 60}
                sinif={`tkv-yerli${y.tasmali ? " tkv-tasmali" : ""}`}
                stil={{ top: `calc(var(--tkv-hp) * ${(y.baslangicDk - bas * 60) / 60})`, height: `calc(var(--tkv-hp) * ${y.uzunlukDk / 60} - 2px)`, left: `${(y.serit / y.seritSayisi) * 100}%`, width: `${100 / y.seritSayisi}%` }}
              />
            ))}
            {yerlesim(g).tasan.map((t) => (
              <button key={t.ogeler[0]?.id} type="button" className="tkv-fazla" style={{ top: `calc(var(--tkv-hp) * ${(t.baslangicDk - bas * 60) / 60})` }} aria-label={`${gunMetni(g)}: ${t.ogeler.length} kayıt daha`} title={`${t.ogeler.length} kayıt daha: günün listesini aç`} onClick={() => onGun(g, gunOgeleri(g))}>+{t.ogeler.length}</button>
            ))}
            {g === bugunIso && cizgi !== null ? (
              <span className="tkv-simdi" style={{ top: `calc(var(--tkv-hp) * ${cizgi})` }} role="separator" aria-label={`Şimdi ${an.slice(11, 16)}`}>
                <span className="tkv-simdi-et num" aria-hidden="true">{an.slice(11, 16)}</span>
              </span>
            ) : null}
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
