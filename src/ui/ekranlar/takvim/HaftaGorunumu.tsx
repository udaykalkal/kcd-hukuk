import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useSaatYuksekligi } from "../../ds";
import { yerelAn } from "../../../alan/durusma/sorgular";
import { gunAdi, gunKisaAdi, gunMetni, gunYerlesimi, ogeSatirlari, saatAraligi, TUR_ADI, type TakvimOgesi } from "../../../alan/takvim/sorgular";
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
type Yerlesimler = ReturnType<typeof gunYerlesimi>;
/**
 * Entries that overlap in time share one block ("2 duruşma · 10:55") instead of squeezed lanes: the block opens the day list.
 * A lone entry keeps its own full-width box; entries beyond the two lanes join the block they belong to.
 */
function kumeler(d: Yerlesimler): { baslangicDk: number; uzunlukDk: number; ogeler: TakvimOgesi[]; tek: Yerlesimler["yerli"][number] | null }[] {
  const kumeler: { baslangicDk: number; sonDk: number; ogeler: TakvimOgesi[]; tek: Yerlesimler["yerli"][number] | null }[] = [];
  for (const y of [...d.yerli].sort((a, b) => a.baslangicDk - b.baslangicDk)) {
    const son = kumeler[kumeler.length - 1];
    if (son && y.baslangicDk < son.sonDk) {
      son.ogeler.push(y.oge);
      son.sonDk = Math.max(son.sonDk, y.baslangicDk + y.uzunlukDk);
      son.tek = null;
    } else kumeler.push({ baslangicDk: y.baslangicDk, sonDk: y.baslangicDk + y.uzunlukDk, ogeler: [y.oge], tek: y });
  }
  for (const t of d.tasan) {
    const k = kumeler.find((x) => t.baslangicDk >= x.baslangicDk && t.baslangicDk < x.sonDk);
    if (k) {
      k.ogeler.push(...t.ogeler);
      k.tek = null;
    }
  }
  return kumeler.map((k) => ({ baslangicDk: k.baslangicDk, uzunlukDk: k.sonDk - k.baslangicDk, ogeler: k.ogeler, tek: k.tek }));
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
        {cizilen.some(o=>o.saat===undefined) && <div className="tkv-satir tkv-gunboyu" role="row">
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
        </div>}
      </div>
      <div ref={saatAlani} className="tkv-satir tkv-saatler" role="row">
        <div className="tkv-kose tkv-saat-etiketleri" aria-hidden="true">
          {saatler.map((h) => <span key={h}>{String(h).padStart(2, "0")}:00</span>)}
          {/* the time of the red line sits in the hour column, so it never covers the title of an entry */}
          {gunler.includes(bugunIso) && cizgi !== null ? <div className="tkv-simdi-et num" style={{ top: `calc(var(--tkv-hp) * ${cizgi})` }}>{an.slice(11, 16)}</div> : null}
        </div>
        {gunler.map((g) => (
          <div key={g} role="gridcell" className={`tkv-sutun${g === bugunIso ? " tkv-bugun" : ""}${haftaSonu(g) ? " tkv-hs" : ""}`}>
            {kumeler(yerlesim(g)).map((k) => {
              const ust = `calc(var(--tkv-hp) * ${(k.baslangicDk - bas * 60) / 60})`;
              if (k.tek) {
                const y = k.tek;
                return (
                  <OgeDugmesi
                    key={y.oge.id}
                    oge={y.oge}
                    uyarilar={uyarilar.get(y.oge.id) ?? []}
                    onAc={onAc}
                    ikinci={y.uzunlukDk >= 60}
                    sinif="tkv-yerli"
                    stil={{ top: ust, height: `calc(var(--tkv-hp) * ${y.uzunlukDk / 60} - 2px)`, left: 0, width: "100%" }}
                  />
                );
              }
              const ilk = k.ogeler[0];
              if (!ilk) return null;
              const ayni = k.ogeler.every((o) => o.tur === ilk.tur);
              const ad = ayni ? TUR_ADI[ilk.tur].toLocaleLowerCase("tr") : "kayıt";
              const uyari = k.ogeler.some((o) => (uyarilar.get(o.id) ?? []).length > 0);
              return (
                <button
                  key={ilk.id}
                  type="button"
                  className={`tkv-oge tkv-yerli tkv-kume tkv-t-${ilk.tur}${uyari ? " tkv-cakisma" : ""}`}
                  style={{ top: ust, height: `calc(var(--tkv-hp) * ${k.uzunlukDk / 60} - 2px)`, left: 0, width: "100%" }}
                  aria-label={`${gunMetni(g)}: ${k.ogeler.length} ${ad}, ${ilk.saat ?? ""} saatinden başlıyor`}
                  title={k.ogeler.map((o) => ogeSatirlari(o).ust).join("\n")}
                  onClick={() => onGun(g, k.ogeler)}
                >
                  <span className="tkv-oge-ust"><span className="tkv-oge-b">{k.ogeler.length} {ad} · <span className="num">{ilk.saat ?? ""}</span></span></span>
                </button>
              );
            })}
            {g === bugunIso && cizgi !== null ? (
              <span className="tkv-simdi" style={{ top: `calc(var(--tkv-hp) * ${cizgi})` }} role="separator" aria-label={`Şimdi ${an.slice(11, 16)}`} />
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The week on a phone: seven days one under the other, each with its entries as rows. */
export function HaftaGundemi({ gunler, ogeler, uyarilar, bugunIso, onAc }: Omit<Ortak, "simdi">) {
  // days with nothing in them are one line each run ("Salı–Pazar: kayıt yok"), not a dash per day; today always has its own section
  const parcalar: ({ tur: "gun"; g: string } | { tur: "bos"; ilk: string; son: string })[] = [];
  for (const g of gunler) {
    const bos = g !== bugunIso && !ogeler.some((o) => o.gun === g);
    const son = parcalar[parcalar.length - 1];
    if (!bos) parcalar.push({ tur: "gun", g });
    else if (son?.tur === "bos") son.son = g;
    else parcalar.push({ tur: "bos", ilk: g, son: g });
  }
  return (
    <div className="tkv-gundem" aria-label="Hafta">
      {parcalar.map((p) => {
        if (p.tur === "bos") return <p key={`b-${p.ilk}`} className="small faint tkv-bos-aralik">{p.ilk === p.son ? gunAdi(p.ilk) : `${gunAdi(p.ilk)}–${gunAdi(p.son)}`}: kayıt yok</p>;
        const g = p.g;
        const liste = ogeler.filter((o) => o.gun === g);
        return (
          <section key={g} className={`tkv-gundem-gun${g === bugunIso ? " tkv-bugun" : ""}`} aria-label={`${gunAdi(g)} ${gunMetni(g)}`}>
            <h3>{gunAdi(g)} <span className="num">{gunMetni(g)}</span>{g === bugunIso ? <span className="chip accent">Bugün</span> : null}</h3>
            {liste.length === 0 ? <p className="small faint">Kayıt yok</p> : liste.map((o) => <OgeDugmesi key={o.id} oge={o} uyarilar={uyarilar.get(o.id) ?? []} onAc={onAc} />)}
          </section>
        );
      })}
    </div>
  );
}
