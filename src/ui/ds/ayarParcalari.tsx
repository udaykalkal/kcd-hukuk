import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { Ikon, type IkonAd } from "../app/Ikon";

/**
 * The parts the rebuilt Ayarlar is made of: a card (title, one muted sentence, its state in one line, at most two buttons),
 * the tabs inside a tool's window, a list with a search box and 50 a page, and the small memory that keeps a tool's last
 * run while the page is open.
 */

/** A card of Ayarlar. `isik` puts the green or red light of a connection before the title. */
export function Kart({ baslik, aciklama, durum, isik, etiket, dugmeler, children }: { baslik: string; aciklama: string; durum?: ReactNode; isik?: "iyi" | "kotu"; etiket?: string; dugmeler?: ReactNode; children?: ReactNode }) {
  return (
    <section className="card ayar-kart" aria-label={etiket ?? baslik}>
      <div className="ayar-kart-ust">
        {isik ? <span className={isik === "iyi" ? "light" : "light bad"} aria-hidden="true" /> : null}
        <h3 className="card-t">{baslik}</h3>
      </div>
      <p className="small muted">{aciklama}</p>
      {durum ? <p className="small ayar-durum">{durum}</p> : null}
      {children}
      {dugmeler ? <div className="btn-row">{dugmeler}</div> : null}
    </section>
  );
}

/** A small number with its name under it (the totals of a report). */
export function Rakam({ sayi, ad }: { sayi: number | string; ad: string }) {
  return (
    <div className="ayar-rakam">
      <b>{typeof sayi === "number" ? sayi.toLocaleString("tr-TR") : sayi}</b>
      <span className="small muted">{ad}</span>
    </div>
  );
}

export interface SekmeTanimi {
  id: string;
  ad: string;
  /** A count shown after the name. */
  sayi?: number;
  /** An icon before the name (from `ikonHaritasi`). */
  ikon?: IkonAd;
}

/** The tabs at the top of a tool's window. Only the chosen tab's body is on the page. */
export function Sekmeler({ etiket, sekmeler, secili, onSec }: { etiket: string; sekmeler: readonly SekmeTanimi[]; secili: string; onSec: (id: string) => void }) {
  return (
    <div className="tabs ayar-sekmeler" role="tablist" aria-label={etiket}>
      {sekmeler.map((s) => (
        <button key={s.id} type="button" className="tab" role="tab" aria-selected={secili === s.id} onClick={() => onSec(s.id)}>
          {s.ikon ? <Ikon ad={s.ikon} /> : null}
          {s.ad}
          {s.sayi !== undefined ? <span className="count">{s.sayi.toLocaleString("tr-TR")}</span> : null}
        </button>
      ))}
    </div>
  );
}

export const SAYFA_BOYU = 50;

const kucuk = (m: string): string => m.toLocaleLowerCase("tr");

/**
 * A list the lawyer can search and page: a search box over the text of each line, the count, and 50 lines a page. `satirlar`
 * is called with the lines of the page and with every line the search leaves, so a tool can offer "Tümünü seç" for what the
 * lawyer sees.
 */
export function SayfaliListe<T>({ etiket, ogeler, metin, bos = "Kayıt yok.", satirlar, baslangic = "" }: { baslangic?: string; etiket: string; ogeler: readonly T[]; metin: (o: T) => string; bos?: string; satirlar: (sayfa: readonly T[], suzulen: readonly T[]) => ReactNode }) {
  const [sorgu, setSorgu] = useState(baslangic);
  const [sayfa, setSayfa] = useState(0);
  const aranan = kucuk(sorgu.trim());
  const suzulen = aranan === "" ? ogeler : ogeler.filter((o) => kucuk(metin(o)).includes(aranan));
  const sayfaSayisi = Math.max(1, Math.ceil(suzulen.length / SAYFA_BOYU));
  const simdiki = Math.min(sayfa, sayfaSayisi - 1);
  const bu = suzulen.slice(simdiki * SAYFA_BOYU, (simdiki + 1) * SAYFA_BOYU);
  if (ogeler.length === 0) return <p className="small muted">{bos}</p>;
  return (
    <div className="ayar-liste">
      <div className="ayar-ara">
        <input className="input" type="search" autoComplete="off" aria-label={`${etiket}: ara`} placeholder="Ara" value={sorgu} onChange={(e) => { setSorgu(e.target.value); setSayfa(0); }} />
        <span className="small muted">{suzulen.length.toLocaleString("tr-TR")}{suzulen.length !== ogeler.length ? ` / ${ogeler.length.toLocaleString("tr-TR")}` : ""} kayıt</span>
      </div>
      {suzulen.length === 0 ? <p className="small muted">{ogeler.length === 0 ? bos : "Aramaya uyan kayıt yok."}</p> : satirlar(bu, suzulen)}
      {sayfaSayisi > 1 ? (
        <div className="btn-row ayar-sayfa">
          <button type="button" className="btn ghost sm" disabled={simdiki === 0} onClick={() => setSayfa(simdiki - 1)}>Önceki</button>
          <span className="small">Sayfa {simdiki + 1} / {sayfaSayisi}</span>
          <button type="button" className="btn ghost sm" disabled={simdiki + 1 >= sayfaSayisi} onClick={() => setSayfa(simdiki + 1)}>Sonraki</button>
        </div>
      ) : null}
    </div>
  );
}

/** What a tool's window remembers between being closed and opened again; it lives with the Ayarlar page and nowhere else. */
export type AracDepo = Map<string, unknown>;
export const AracDepoBaglami = createContext<AracDepo | null>(null);

/**
 * `useState` whose value is also put in the page's tool memory under `anahtar`, so a card that is shown again (the window
 * closed and opened, another group visited) finds its last preview or list as it left it. Without a memory (a card on its
 * own) it is plain state. Only the result of a run is kept this way, never a run that is going on.
 */
export function useKalici<T>(anahtar: string, ilk: T | (() => T)): [T, (sonraki: T | ((onceki: T) => T)) => void] {
  const depo = useContext(AracDepoBaglami);
  const [deger, setDeger] = useState<T>(() => (depo?.has(anahtar) ? (depo.get(anahtar) as T) : typeof ilk === "function" ? (ilk as () => T)() : ilk));
  const son = useRef(deger);
  function yaz(sonraki: T | ((onceki: T) => T)): void {
    const y = typeof sonraki === "function" ? (sonraki as (o: T) => T)(son.current) : sonraki;
    son.current = y;
    depo?.set(anahtar, y);
    setDeger(y);
  }
  return [deger, yaz];
}
