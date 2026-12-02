import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { YoneticiIsareti } from "./Liste";

/**
 * The parts the rebuilt Ayarlar is made of: a card (title, one muted sentence, its state in one line, at most two buttons),
 * the tabs inside a tool's window, a list with a search box and 50 a page, and the small memory that keeps a tool's last
 * run while the page is open.
 */

/** A card of Ayarlar. `isik` puts the green or red light of a connection before the title. */
export function Kart({ baslik, aciklama, durum, isik, etiket, dugmeler, yalnizYonetici, altta, children }: { baslik: string; /** A part inside another card: a quieter heading, no card of its own (Ayarlar › Ben groups its settings this way). */ altta?: boolean | undefined; aciklama: string; durum?: ReactNode; isik?: "iyi" | "kotu"; etiket?: string; /** Marks a card only a yönetici sees. */ yalnizYonetici?: boolean; dugmeler?: ReactNode; children?: ReactNode }) {
  if (altta) {
    // one setting per line: its name and one short sentence at the left, its control at the right edge (2.21)
    return (
      <section className="ayar-satir" aria-label={etiket ?? baslik}>
        <div className="ayar-satir-metin">
          <h4 className="ayar-alt-t">{baslik}</h4>
          {aciklama ? <p className="small muted">{aciklama}</p> : null}
          {durum ? <p className="small ayar-durum">{durum}</p> : null}
        </div>
        {children || dugmeler ? <div className="ayar-satir-denetim">{children}{dugmeler ? <div className="btn-row">{dugmeler}</div> : null}</div> : null}
      </section>
    );
  }
  return (
    <section className="card ayar-kart" aria-label={etiket ?? baslik}>
      <div className="ayar-kart-ust">
        {isik && !durum ? <span className={isik === "iyi" ? "light" : "light bad"} aria-hidden="true" /> : null}
        <h3 className="card-t">{baslik}</h3>
        {yalnizYonetici ? <YoneticiIsareti /> : null}
      </div>
      {aciklama ? <p className="small muted">{aciklama}</p> : null}
      {durum ? <p className="small ayar-durum">{durum}</p> : null}
      {children}
      {dugmeler ? <div className="btn-row">{dugmeler}</div> : null}
    </section>
  );
}

export const SAYFA_BOYU = 50;

const kucuk = (m: string): string => m.toLocaleLowerCase("tr");

/**
 * A list the lawyer can search and page: a search box over the text of each line, the count, and 50 lines a page. `satirlar`
 * is called with the lines of the page and with every line the search leaves, so a tool can offer "Tümünü seç" for what the
 * lawyer sees.
 */
export function SayfaliListe<T>({ etiket, ogeler, metin, bos = "Kayıt yok.", satirlar, baslangic = "", sayfaBoyu = SAYFA_BOYU }: { baslangic?: string; sayfaBoyu?: number; etiket: string; ogeler: readonly T[]; metin: (o: T) => string; bos?: string; satirlar: (sayfa: readonly T[], suzulen: readonly T[]) => ReactNode }) {
  const [sorgu, setSorgu] = useState(baslangic);
  const [sayfa, setSayfa] = useState(0);
  const aranan = kucuk(sorgu.trim());
  const suzulen = aranan === "" ? ogeler : ogeler.filter((o) => kucuk(metin(o)).includes(aranan));
  const sayfaSayisi = Math.max(1, Math.ceil(suzulen.length / sayfaBoyu));
  const simdiki = Math.min(sayfa, sayfaSayisi - 1);
  const bu = suzulen.slice(simdiki * sayfaBoyu, (simdiki + 1) * sayfaBoyu);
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
