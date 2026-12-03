import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { kurusOku, liraMetni, type Kurus } from "../../cekirdek/para";
import { bugun, gunMetni } from "../../cekirdek/tarih";
import type { HesapAdimi, HesapReddi, HesapSonucu } from "../../alan/hesap/sonuc";

/**
 * Release 2.20, task 20-DS-01: the ONE result of every calculator (contract C-sonuc). The main figure, at most three summary
 * figures, the table of steps (no · step and formula · basis · amount), the legal basis, the warnings, the tariff day once,
 * the temporary-figure note when there is one, and, only when a second scenario is given, the compare box A · B · Fark of the
 * RESULTS. Nothing else is drawn: the actions are passed in by the screen and drawn once, one of them filled at most.
 */

/** One action under the result. `ana` fills it (only the first filled one is). `anahtar: "yazdir"` without `onClick` prints this result (needs the `yazdir` prop). */
export interface CetvelEylemi {
  anahtar: string;
  ad: string;
  onClick?: () => void;
  ana?: boolean;
  devre?: boolean;
}

export interface CetvelYazdir {
  /** The sheet's title ("Harç hesabı"). */
  baslik: string;
  /** What was typed, as a short list (label · value). */
  girdiler?: { ad: string; deger: string }[];
  simdi: Date;
}

/** The other scenario of the same calculation (B); the first is `sonuc` (A). */
export interface CetvelKarsi {
  ad: string;
  sonuc: HesapSonucu;
}

export interface HesapCetveliProps {
  sonuc: HesapSonucu | HesapReddi;
  /** The name of this scenario in the compare box (default "A"). */
  ad?: string;
  karsi?: CetvelKarsi;
  eylemler?: readonly CetvelEylemi[];
  yazdir?: CetvelYazdir;
  /** On a phone a quiet line with the main figure while the result is out of view (default on). */
  yapiskan?: boolean;
  /** Where the actions are drawn instead of under the result (the calculator page's header, `hesap-A.png`): the same buttons, once. */
  eylemHedefi?: HTMLElement | null;
}

const TUTAR = /^-?\d{1,3}(?:\.\d{3})*,\d{2} TL$/;
const SON_FIGUR = /^(.*\S)\s+(-?\d{1,3}(?:\.\d{3})*,\d{2} TL)$/;
const ESIT_SON = /^(.*) = (-?\d{1,3}(?:\.\d{3})*,\d{2} TL)$/;
const GECICI_ON = "Resmî tablo yerine bu hesaba özel değer kullanıldı";
const BEKLIYOR = " · tarife günü: avukat onayı bekliyor";
const MINUS = "−";

/** How one step is drawn: its words, its formula (under the words), the figure it arrives at (own column). */
export interface AdimGorunumu {
  ad: string;
  formul?: string;
  tutar?: string;
}

/** A step's printed line is cut, never rewritten: the closing figure goes to the amount column, the formula under the words. */
export function adimGorunumu(a: HesapAdimi): AdimGorunumu {
  const ne = a.ne.trim();
  const e = a.tutar !== undefined ? ESIT_SON.exec(ne) : null;
  if (e && e[1] !== undefined && e[2] !== undefined) {
    const bas = e[1].trim();
    const kesim = bas.lastIndexOf(": ");
    if (a.formul && kesim >= 0) return { ad: bas.slice(0, kesim).trim(), formul: bas.slice(kesim + 2).trim(), tutar: e[2] };
    if (a.formul) {
      // "Dava değeri 100.000,00 TL × %6,831": the words before the first figure are the step, the rest its formula
      const m = /^(.*?)\s+(?=[−-]?\d|%)(.+)$/.exec(bas);
      const ad = m?.[1]?.replace(/\s*=\s*$/, "");
      // a cut that leaves an operator at the end of the words ("3 yıl ×") is in the middle of the formula: no cut then
      if (m && ad && m[2] && !/[×÷+−-]$/.test(ad)) return { ad, formul: m[2], tutar: e[2] };
      return { ad: bas, tutar: e[2] };
    }
    return { ad: bas, tutar: e[2] };
  }
  const s = a.tutar !== undefined ? SON_FIGUR.exec(ne) : null;
  if (s && s[1] !== undefined && s[2] !== undefined && !/[.;]$/.test(s[1])) return { ad: s[1], tutar: s[2] };
  return { ad: ne };
}

interface OzetFigur {
  ad: string;
  deger: string;
}

/** The summary figures: the second large figure and the items, never the main figure again; the first three are tiles, the rest a quiet line. */
export function ozetFigurleri(s: HesapSonucu): { kutular: OzetFigur[]; diger: OzetFigur[] } {
  const hepsi: OzetFigur[] = [];
  if (s.ikinci) hepsi.push({ ad: s.ikinci.alt ?? "", deger: s.ikinci.buyuk });
  for (const k of s.kalemler) hepsi.push({ ad: k.ad, deger: k.deger });
  const aday = hepsi.filter((f) => f.deger !== s.buyuk);
  return { kutular: aday.slice(0, 3), diger: aday.slice(3) };
}

/** "Tarife günü: …" once: lines naming the same day are one line; "avukat onayı bekliyor" when any of them says so. */
export function tarifeSatirlari(liste: readonly string[]): { metin: string; bekliyor: boolean }[] {
  const gruplar = new Map<string, boolean>();
  for (const x of liste) {
    const bekliyor = x.endsWith(BEKLIYOR);
    const taban = bekliyor ? x.slice(0, -BEKLIYOR.length) : x;
    gruplar.set(taban, (gruplar.get(taban) ?? false) || bekliyor);
  }
  return [...gruplar].map(([metin, bekliyor]) => ({ metin, bekliyor }));
}

function tutariOku(deger: string): Kurus | undefined {
  if (!TUTAR.test(deger.trim())) return undefined;
  const k = kurusOku(deger.trim());
  return k.ok ? k.deger : undefined;
}

function farkMetni(a: string | undefined, b: string | undefined): string {
  const x = a === undefined ? undefined : tutariOku(a);
  const y = b === undefined ? undefined : tutariOku(b);
  if (x === undefined || y === undefined) return "";
  const d = (y - x) as Kurus;
  if (d === 0) return "0,00 TL";
  return `${d > 0 ? "+" : MINUS}${liraMetni(Math.abs(d) as Kurus)} TL`;
}

interface KarsiSatiri {
  ad: string;
  a?: string;
  b?: string;
}

/** The rows of the compare box: the main figure and every summary figure of the two results, matched by name. */
export function karsiSatirlari(a: HesapSonucu, b: HesapSonucu): KarsiSatiri[] {
  const sat: KarsiSatiri[] = [{ ad: "Sonuç", a: a.buyuk, b: b.buyuk }];
  const ad = (s: HesapSonucu): OzetFigur[] => [...(s.ikinci ? [{ ad: s.ikinci.alt ?? "İkinci tutar", deger: s.ikinci.buyuk }] : []), ...s.kalemler.map((k) => ({ ad: k.ad, deger: k.deger }))];
  const sol = ad(a);
  const sag = ad(b);
  for (const f of sol) sat.push({ ad: f.ad, a: f.deger, ...(sag.find((g) => g.ad === f.ad) ? { b: sag.find((g) => g.ad === f.ad)!.deger } : {}) });
  for (const g of sag) if (!sol.some((f) => f.ad === g.ad)) sat.push({ ad: g.ad, b: g.deger });
  return sat;
}

/** The ledger is a div table (role="table"): the kit allows no bare table element, and a grid lets the basis move under the step on a phone. */
function AdimTablosu({ s }: { s: HesapSonucu }) {
  return (
    <div className="hc-tablo" role="table" aria-label="Hesap adımları">
      <div className="hc-bas hc-satir" role="row">
        <span className="hc-no" role="columnheader">No</span>
        <span role="columnheader">Adım</span>
        <span className="hc-dayanak-b" role="columnheader">Dayanak</span>
        <span className="hc-tutar" role="columnheader">Tutar</span>
      </div>
      {s.adimlar.map((a) => {
        const g = adimGorunumu(a);
        return (
          <div key={a.no} className="hc-satir" role="row">
            <span className="hc-no num" role="cell">{a.no}</span>
            <span className="hc-adim-h" role="cell">
              <span className="hc-adim">{g.ad}</span>
              {g.formul ? <span className="hc-formul">{g.formul}</span> : null}
            </span>
            <span className="hc-dayanak" role="cell">{a.dayanak ?? ""}</span>
            <span className={g.tutar ? "hc-tutar num" : "hc-tutar hc-bos num"} role="cell">{g.tutar ?? ""}</span>
          </div>
        );
      })}
    </div>
  );
}

/** What stands around the table, shared by the screen and the sheet: the tariff day, the temporary figure, the basis, the warnings. */
function Notlar({ s }: { s: HesapSonucu }) {
  const tarife = tarifeSatirlari(s.tarifeGunleri);
  const gecici = s.geciciDegerler.length > 0 ? `${GECICI_ON}: ${s.geciciDegerler.join(", ")}` : "";
  const uyarilar = s.uyarilar.filter((u) => !u.startsWith(GECICI_ON));
  return (
    <>
      {tarife.map((t) => (
        <p key={t.metin} className="hc-tarife">
          {t.metin}
          {t.bekliyor ? <> · <span className="hc-bekliyor">avukat onayı bekliyor</span></> : null}
        </p>
      ))}
      {gecici ? <p className="hc-gecici">{gecici}</p> : null}
      {s.dayanak.length > 0 ? (
        <div className="hc-dayanaklar">
          <p className="hc-etiket">Dayanak</p>
          <ul aria-label="Dayanak">{s.dayanak.map((d) => <li key={d}>{d}</li>)}</ul>
        </div>
      ) : null}
      {uyarilar.length > 0 ? (
        <ul className="hc-uyarilar" aria-label="Dikkat edilecekler">{uyarilar.map((u) => <li key={u}>{u}</li>)}</ul>
      ) : null}
    </>
  );
}

function Ozet({ s }: { s: HesapSonucu }) {
  const { kutular, diger } = ozetFigurleri(s);
  return (
    <>
      {kutular.length > 0 ? (
        <dl className="hc-ozet">
          {kutular.map((f) => (
            <div key={`${f.ad}|${f.deger}`} className="hc-ozet-kutu">
              <dt className="hc-ozet-ad">{f.ad}</dt>
              <dd className="hc-ozet-deger num">{f.deger}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {diger.length > 0 ? <p className="hc-diger">{diger.map((f) => `${f.ad} ${f.deger}`).join(" · ")}</p> : null}
    </>
  );
}

function KarsiKutusu({ a, b, ad }: { a: HesapSonucu; b: CetvelKarsi; ad: string }) {
  return (
    <div className="hc-karsi" role="table" aria-label={`${ad} ve ${b.ad} karşılaştırması`}>
      <div className="hc-bas hc-satir" role="row">
        <span role="columnheader" />
        <span className="hc-sag" role="columnheader">{ad}</span>
        <span className="hc-sag" role="columnheader">{b.ad}</span>
        <span className="hc-sag" role="columnheader">Fark</span>
      </div>
      {karsiSatirlari(a, b.sonuc).map((r) => (
        <div key={r.ad} className="hc-satir" role="row">
          <span className="hc-karsi-ad" role="rowheader">{r.ad}</span>
          <span className="hc-sag num" role="cell">{r.a ?? ""}</span>
          <span className="hc-sag num" role="cell">{r.b ?? ""}</span>
          <span className="hc-sag num hc-fark" role="cell">{farkMetni(r.a, r.b)}</span>
        </div>
      ))}
    </div>
  );
}

/** The A4 sheet: drawn only while printing, the program around it hidden by `hesapYazdir.css`; dismissed by the next press or key. */
function Kagit({ s, y, onBitti }: { s: HesapSonucu; y: CetvelYazdir; onBitti: () => void }) {
  useEffect(() => {
    window.print();
  }, []);
  useEffect(() => {
    window.addEventListener("pointerdown", onBitti, { once: true, capture: true });
    window.addEventListener("keydown", onBitti, { once: true, capture: true });
    return () => {
      window.removeEventListener("pointerdown", onBitti, { capture: true });
      window.removeEventListener("keydown", onBitti, { capture: true });
    };
  }, [onBitti]);
  return createPortal(
    <div className="hk-yazdir-kok" aria-hidden="true">
      <article className="hk-yazdir hc-kagit">
        <h1>{y.baslik}</h1>
        <p className="hk-yazdir-tarih">{gunMetni(bugun(y.simdi))}</p>
        {y.girdiler && y.girdiler.length > 0 ? (
          <ul className="hk-yazdir-girdi">{y.girdiler.map((g) => <li key={g.ad}><span>{g.ad}</span> <strong>{g.deger}</strong></li>)}</ul>
        ) : null}
        <p className="hk-yazdir-buyuk">{s.buyuk}</p>
        {s.alt ? <p>{s.alt}</p> : null}
        <Ozet s={s} />
        <AdimTablosu s={s} />
        <Notlar s={s} />
      </article>
    </div>,
    document.body,
  );
}

/** The main figure's line for a phone: shown while the result itself is out of view. */
function useGorunmuyor(ref: React.RefObject<HTMLElement | null>, acik: boolean): boolean {
  const [yok, setYok] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!acik || !el || typeof IntersectionObserver === "undefined") return;
    const g = new IntersectionObserver((e) => setYok(!(e[e.length - 1]?.isIntersecting ?? true)));
    g.observe(el);
    return () => g.disconnect();
  }, [ref, acik]);
  return acik && yok;
}

export function HesapCetveli({ sonuc, ad = "A", karsi, eylemler = [], yazdir, yapiskan = true, eylemHedefi = null }: HesapCetveliProps): ReactNode {
  const ustRef = useRef<HTMLDivElement>(null);
  const [kagit, setKagit] = useState(false);
  const kaldir = useCallback(() => setKagit(false), []);
  const gorunmuyor = useGorunmuyor(ustRef, yapiskan && sonuc.ok);
  if (!sonuc.ok) {
    return (
      <section className="hc" aria-label="Sonuç">
        <p className="hc-red" role="status">{sonuc.metin || "Girdileri tamamlayın"}</p>
      </section>
    );
  }
  const ilkAna = eylemler.findIndex((e) => e.ana);
  const eylemSatiri = eylemler.length > 0 ? (
    <div className={eylemHedefi ? "hc-eylem hc-eylem-ust" : "btn-row hc-eylem"}>
      {eylemler.map((e, i) => {
        const bas = e.anahtar === "yazdir" && !e.onClick;
        if (bas && !yazdir) return null;
        return (
          <button key={e.anahtar} type="button" className={i === ilkAna ? (eylemHedefi ? "btn tint" : "btn primary") : "btn"} disabled={e.devre} aria-label={e.ad} onClick={bas ? () => setKagit(true) : e.onClick}>
            {eylemHedefi && e.anahtar === "kopyala" ? "Kopyala" : e.ad}
          </button>
        );
      })}
    </div>
  ) : null;
  return (
    <section className="hc" aria-label="Sonuç" aria-live="polite">
      <div className="hc-bant">
        <div className="hc-ust" ref={ustRef}>
          <p className="hc-buyuk num">{sonuc.buyuk}</p>
          {sonuc.alt ? <p className="hc-alt">{sonuc.alt}</p> : null}
        </div>
        <Ozet s={sonuc} />
      </div>
      {sonuc.adimlar.length > 0 ? <AdimTablosu s={sonuc} /> : null}
      {sonuc.adimlar.length > 0 ? <p className="hc-toplam"><span>Sonuç</span><span className="num">{sonuc.buyuk}</span></p> : null}
      <Notlar s={sonuc} />
      {karsi ? <KarsiKutusu a={sonuc} b={karsi} ad={ad} /> : null}
      {eylemHedefi ? (eylemSatiri ? createPortal(eylemSatiri, eylemHedefi) : null) : eylemSatiri}
      {kagit && yazdir ? <Kagit s={sonuc} y={yazdir} onBitti={kaldir} /> : null}
      {gorunmuyor ? <div className="hc-yapiskan" aria-hidden="true">{sonuc.buyuk}</div> : null}
    </section>
  );
}
