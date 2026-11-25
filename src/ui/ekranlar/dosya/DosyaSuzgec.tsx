import { useEffect, useId, useRef, useState } from "react";
import { durumTonu, type Suzgec } from "../../../alan/dosya/sorguListe";

export interface Secenek {
  deger: string;
  adet: number;
  /** What the panel shows when it is not the value itself ("Ad Soyad (KISA)"). */
  etiket?: string;
  /** A value the naming rule could not place: listed under a small "Diğer" heading. */
  diger?: boolean;
}

export interface SuzgecSecenekleri {
  durum: Secenek[];
  sorumlu: Secenek[];
  buro: Secenek[];
}

type Alan = "durumlar" | "sorumlular" | "burolar";
const GRUPLAR: { alan: Alan; secenek: keyof SuzgecSecenekleri; ad: string; tonlu?: boolean }[] = [
  { alan: "durumlar", secenek: "durum", ad: "Durum", tonlu: true },
  { alan: "sorumlular", secenek: "sorumlu", ad: "Sorumlu" },
  { alan: "burolar", secenek: "buro", ad: "Büro" },
];

const degistir = (liste: readonly string[], v: string): string[] => (liste.includes(v) ? liste.filter((x) => x !== v) : [...liste, v]);

/** The active filters as one flat list of (group, value) pairs: the count on the button and the removable chips. */
export function etkinSuzgecler(f: Suzgec): { alan: Alan; ad: string; deger: string }[] {
  return GRUPLAR.flatMap((g) => f[g.alan].map((deger) => ({ alan: g.alan, ad: g.ad, deger })));
}

export function SuzgecCipleri({ f, onF }: { f: Suzgec; onF: (f: Suzgec) => void }) {
  const liste = etkinSuzgecler(f);
  if (liste.length === 0) return null;
  return (
    <div className="dl2-cipler" role="group" aria-label="Etkin süzgeçler">
      {liste.map((c) => (
        <button
          key={`${c.alan}:${c.deger}`}
          type="button"
          className="chip accent dl2-cip"
          aria-label={`${c.ad}: ${c.deger} süzgecini kaldır`}
          onClick={() => onF({ ...f, [c.alan]: f[c.alan].filter((x) => x !== c.deger) })}
        >
          {c.ad}: {c.deger} <span aria-hidden="true">×</span>
        </button>
      ))}
      {liste.length > 1 ? (
        <button type="button" className="btn link dl2-hepsini" onClick={() => onF({ ...f, durumlar: [], sorumlular: [], burolar: [] })}>Tümünü temizle</button>
      ) : null}
    </div>
  );
}

/**
 * "Filtreler" button and the panel it opens: a popover under the button, a bottom sheet at phone width (screens.css).
 * The choices apply as they are made; "Uygula" only closes. Escape, a click outside and "Uygula" return focus to the button.
 */
export function SuzgecPaneli({ f, onF, secenekler }: { f: Suzgec; onF: (f: Suzgec) => void; secenekler: SuzgecSecenekleri }) {
  const [acik, setAcik] = useState(false);
  const dugme = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const kimlik = useId();
  const sayi = etkinSuzgecler(f).length;

  function kapat() {
    setAcik(false);
    dugme.current?.focus();
  }

  useEffect(() => {
    if (!acik) return;
    panel.current?.focus();
    const tus = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setAcik(false);
      dugme.current?.focus();
    };
    const disTik = (e: MouseEvent) => {
      const hedef = e.target as Node;
      if (panel.current?.contains(hedef) || dugme.current?.contains(hedef)) return;
      setAcik(false);
      // focus goes back to the button unless the click landed on something that takes focus itself
      if (!(hedef instanceof Element && hedef.closest("input, select, textarea, button, a, [tabindex]"))) dugme.current?.focus();
    };
    document.addEventListener("keydown", tus);
    document.addEventListener("mousedown", disTik);
    return () => {
      document.removeEventListener("keydown", tus);
      document.removeEventListener("mousedown", disTik);
    };
  }, [acik]);

  function secenekSatiri(s: Secenek, i: number, g: (typeof GRUPLAR)[number]) {
    const id = `${kimlik}-${g.alan}-${i}`;
    return (
      <div key={s.deger} className={`dl2-sec${s.adet === 0 ? " dl2-sifir" : ""}`}>
        <input id={id} type="checkbox" checked={f[g.alan].includes(s.deger)} onChange={() => onF({ ...f, [g.alan]: degistir(f[g.alan], s.deger) })} />
        {g.tonlu ? <span className={`dl2-nokta dl2-d-${durumTonu(s.deger)}`} /> : null}
        <label htmlFor={id} className="dl2-sec-ad">{s.etiket ?? s.deger}</label>
        <span className={`dl2-n${s.adet === 0 ? " dl2-sifir" : ""}`}>{s.adet}</span>
      </div>
    );
  }

  return (
    <div className="dl2-suzgec">
      <button ref={dugme} type="button" className="btn dl2-ac" aria-haspopup="dialog" aria-expanded={acik} onClick={() => setAcik((a) => !a)}>
        {sayi > 0 ? `Filtreler · ${sayi}` : "Filtreler"}
      </button>
      {acik ? (
        <>
          <div className="dl2-perde" aria-hidden="true" />
          <div ref={panel} className="dl2-panel" role="dialog" aria-label="Filtreler" tabIndex={-1}>
            <div className="dl2-panel-ic">
              {GRUPLAR.map((g) => {
                const liste = secenekler[g.secenek];
                if (liste.length === 0) return null;
                return (
                  <fieldset key={g.alan} className="dl2-grup">
                    <legend>{g.ad}</legend>
                    {liste.map((s, i) => (s.diger ? null : secenekSatiri(s, i, g)))}
                    {liste.some((s) => s.diger) ? <div className="dl2-diger">Diğer</div> : null}
                    {liste.map((s, i) => (s.diger ? secenekSatiri(s, i, g) : null))}
                  </fieldset>
                );
              })}
            </div>
            <div className="dl2-panel-alt">
              <button type="button" className="btn" disabled={sayi === 0} onClick={() => onF({ ...f, durumlar: [], sorumlular: [], burolar: [] })}>Temizle</button>
              <button type="button" className="btn primary" onClick={kapat}>Uygula</button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
