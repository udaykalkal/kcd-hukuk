import { enterMi } from "./klavye";
import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { baslikNorm } from "../../cekirdek/metin";
import { Ikon, type IkonAd } from "../app/Ikon";
import { BasHarfler, Kutucuk } from "./Kutucuk";
import { tintOf, type TintAilesi } from "./tint";

/** One thing the picker offers: a client, a file, a court. `kod` is the office's code ("D-0224"), `ek` a quiet second line. */
export interface SecimSecenegi {
  id: string;
  ad: string;
  kod?: string;
  ek?: string;
  /** The tile at the left (a file's kind from `ikonHaritasi`); without it the option shows the initials of its name in a tint of its id (a client). */
  ikon?: IkonAd;
  ton?: TintAilesi;
}

/** The name with the typed text marked (`secici.png`): the first place the text is found, case-blind in Turkish. */
function vurgula(ad: string, sorgu: string): ReactNode {
  const q = sorgu.trim().toLocaleLowerCase("tr");
  const i = q ? ad.toLocaleLowerCase("tr").indexOf(q) : -1;
  if (i < 0 || ad.toLocaleLowerCase("tr").length !== ad.length) return ad;
  return <>{ad.slice(0, i)}<mark className="as-vurgu">{ad.slice(i, i + q.length)}</mark>{ad.slice(i + q.length)}</>;
}

/** Rank of a match: 0 name starts with the typed text, 1 a word of the name starts with it, 2 it is inside, 3 only the code or the second line has it, -1 no match. */
export function secimSirasi(s: SecimSecenegi, sorgu: string): number {
  const q = baslikNorm(sorgu);
  if (q === "") return 0;
  const ad = baslikNorm(s.ad);
  if (ad.startsWith(q)) return 0;
  if (` ${ad}`.includes(` ${q}`)) return 1;
  if (ad.includes(q)) return 2;
  return baslikNorm(`${s.kod ?? ""} ${s.ek ?? ""}`).includes(q) ? 3 : -1;
}

/** The options that fit the typed text: best matches first, the office's own order inside one rank. */
export function secimSuz(secenekler: readonly SecimSecenegi[], sorgu: string): SecimSecenegi[] {
  return secenekler
    .map((s, i) => ({ s, i, r: secimSirasi(s, sorgu) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.s);
}

/**
 * The one picker for a long list (clients, files, courts): a field you type into, a list that narrows as you type, name
 * and code in every row. Nothing is chosen for you: `deger` stays "" until a row is pressed or chosen with Enter; Tab,
 * Escape and leaving the field choose nothing; typing over a chosen row empties the choice. Arrow keys move, Enter
 * chooses, Escape closes the list (and only the list: a window around it stays open). At most `sinir` rows are drawn,
 * the rest are one line that asks for more letters.
 */
export function AramaliSecim({ id, etiket, secenekler, deger, onDegis, yerTutucu = "Yazarak arayın", bosMetin = "Eşleşen kayıt yok", devreDisi = false, sinir = 50, gorunenAd }: {
  id: string;
  /** The accessible name of the field (a visible label next to it should say the same). */
  etiket: string;
  secenekler: readonly SecimSecenegi[];
  /** The chosen option's id, "" while nothing is chosen. */
  deger: string;
  onDegis: (id: string) => void;
  yerTutucu?: string;
  bosMetin?: string;
  devreDisi?: boolean;
  /** Most rows drawn at once. */
  sinir?: number;
  /** How the chosen row is written in the closed field (default: its name). */
  gorunenAd?: (s: SecimSecenegi) => string;
}) {
  const secili = secenekler.find((s) => s.id === deger);
  const yaz = (s: SecimSecenegi | undefined) => (s ? (gorunenAd ? gorunenAd(s) : s.ad) : "");
  const [metin, setMetin] = useState<string | null>(null); // null: the field shows the chosen row
  const [acik, setAcik] = useState(false);
  const [imlec, setImlec] = useState(0);
  const girdi = useRef<HTMLInputElement>(null);
  const liste = useId();
  const gorunen = metin ?? yaz(secili);
  const sorgu = metin ?? "";
  const uyan = useMemo(() => secimSuz(secenekler, sorgu), [secenekler, sorgu]);
  const cizilen = uyan.slice(0, sinir);
  const kalan = uyan.length - cizilen.length;
  const optId = (i: number) => `${liste}-${i}`;

  function kapat() {
    setAcik(false);
    setMetin(null);
  }
  function sec(s: SecimSecenegi) {
    onDegis(s.id);
    setAcik(false);
    setMetin(null);
  }
  function tus(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!acik) {
        setAcik(true);
        setImlec(0);
        return;
      }
      const n = cizilen.length;
      if (n > 0) setImlec((imlec + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
    } else if (enterMi(e) && acik) {
      e.preventDefault(); // a form around the field is not sent by the press that chooses a row
      const s = cizilen[imlec];
      if (s) sec(s);
    } else if (e.key === "Escape" && acik) {
      e.preventDefault(); // closes the list only, not the window around it
      kapat();
    } else if (e.key === "Home" && acik && cizilen.length > 0) {
      e.preventDefault();
      setImlec(0);
    } else if (e.key === "End" && acik && cizilen.length > 0) {
      e.preventDefault();
      setImlec(cizilen.length - 1);
    }
  }
  function degisti(v: string) {
    setMetin(v);
    setAcik(true);
    setImlec(0);
    if (deger !== "") onDegis(""); // the old choice is no longer what the field says
  }

  return (
    <div className="as-kap" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) kapat(); }}>
      <div className="as-alan">
        <input
          ref={girdi}
          id={id}
          className="input as-girdi"
          role="combobox"
          aria-label={etiket}
          aria-expanded={acik}
          aria-controls={liste}
          aria-autocomplete="list"
          aria-activedescendant={acik && cizilen.length > 0 ? optId(imlec) : undefined}
          autoComplete="off"
          placeholder={yerTutucu}
          disabled={devreDisi}
          value={gorunen}
          onChange={(e) => degisti(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onClick={() => { if (!acik && !devreDisi) { setAcik(true); setImlec(0); } }}
          onKeyDown={tus}
        />
        {deger !== "" && !devreDisi ? (
          <button type="button" className="btn ghost icon sm as-temizle" aria-label={`${etiket}: seçimi temizle`} onMouseDown={(e) => e.preventDefault()} onClick={() => { onDegis(""); setMetin(null); girdi.current?.focus(); }}><Ikon ad="kapat" sm /></button>
        ) : null}
      </div>
      {acik ? (
        <ul id={liste} className="as-liste" role="listbox" aria-label={etiket}>
          {cizilen.map((s, i) => (
            <li key={s.id} id={optId(i)} role="option" aria-selected={s.id === deger} className={`as-secenek${i === imlec ? " imlec" : ""}${s.id === deger ? " secili" : ""}`} onMouseDown={(e) => e.preventDefault()} onMouseMove={() => { if (imlec !== i) setImlec(i); }} onClick={() => sec(s)}>
              {s.ikon ? <Kutucuk ikon={s.ikon} ton={s.ton ?? "blue"} /> : <BasHarfler ad={s.ad} ton={s.ton ?? tintOf(s.id)} />}
              <span className="as-ad"><span className="as-ad-ad">{vurgula(s.ad, sorgu)}</span>{s.ek ? <span className="as-ek">{s.ek}</span> : null}</span>
              {s.kod ? <span className="as-kod">{s.kod}</span> : null}
            </li>
          ))}
          {cizilen.length === 0 ? <li className="as-bos" role="presentation">{bosMetin}</li> : null}
          {kalan > 0 ? <li className="as-bos" role="presentation">{kalan} kayıt daha var; yazarak daraltın</li> : null}
        </ul>
      ) : null}
      <span className="sr-only" role="status">{acik ? (uyan.length === 0 ? bosMetin : `${uyan.length} sonuç`) : ""}</span>
    </div>
  );
}
