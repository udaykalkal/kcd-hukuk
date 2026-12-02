import { useDar } from "../../kancalar/useDar";
import { odagiSinirla } from "../../ds/pencereOdagi";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { durumTonu } from "../../../alan/dosya/sorguListe";
import { Ikon } from "../../app/Ikon";

export interface Secenek {
  deger: string;
  adet: number;
  /** What the panel shows when it is not the value itself ("Ad Soyad (KISA)"). */
  etiket?: string;
}

/** One group of the "Filtreler" panel: its name, the values chosen now and the values that can be chosen. */
export interface FiltreGrubu {
  id: string;
  ad: string;
  secili: readonly string[];
  secenekler: readonly Secenek[];
  /** The values carry a status tone (a coloured dot before each). */
  tonlu?: boolean;
  /** A search box over the values of a long group (courts); the chosen ones stay listed. */
  aranabilir?: boolean;
  /** One quiet sentence under the group's name, for a group whose words need saying ("Eski kayıtlar"). */
  aciklama?: string;
}

/** What "Eski kayıtlar" means in a list's filter sheet, for the screens that offer that group. */
export const ESKI_KAYITLAR_ACIKLAMASI = "Kapanmış dosyalar burada toplanır. Hiçbiri silinmez; işaretlerseniz listeye gelir.";

const degistir = (liste: readonly string[], v: string): string[] => (liste.includes(v) ? liste.filter((x) => x !== v) : [...liste, v]);

/** The active filters as one flat list of (group, value) pairs: the count on the button and the removable chips. */
export function etkinFiltreler(gruplar: readonly FiltreGrubu[]): { id: string; ad: string; deger: string }[] {
  return gruplar.flatMap((g) => g.secili.map((deger) => ({ id: g.id, ad: g.ad, deger })));
}

interface Ortak {
  gruplar: readonly FiltreGrubu[];
  /** A group's chosen values changed. */
  onDegis: (id: string, secili: string[]) => void;
  /** Every group is emptied. */
  onTemizle: () => void;
}

/** The removable chips under the list's bar, one per chosen value; "Tümünü temizle" when there are two or more. */
export function FiltreCipleri({ gruplar, onDegis, onTemizle }: Ortak) {
  const liste = etkinFiltreler(gruplar);
  if (liste.length === 0) return null;
  return (
    <div className="dl2-cipler" role="group" aria-label="Etkin süzgeçler">
      {liste.map((c) => (
        <button
          key={`${c.id}:${c.deger}`}
          type="button"
          className="chip accent dl2-cip"
          aria-label={`${c.ad}: ${c.deger} süzgecini kaldır`}
          onClick={() => onDegis(c.id, (gruplar.find((g) => g.id === c.id)?.secili ?? []).filter((x) => x !== c.deger))}
        >
          {c.ad}: {c.deger} <span aria-hidden="true">×</span>
        </button>
      ))}
      {liste.length > 1 ? <button type="button" className="btn link dl2-hepsini" onClick={onTemizle}>Tümünü temizle</button> : null}
    </div>
  );
}

/**
 * "Filtreler" button and the panel it opens: a popover under the button, a bottom sheet at phone width (screens.css).
 * The choices apply as they are made; "Kapat" only closes. Escape, a click outside and "Kapat" return focus to the button.
 * Every list screen (Dosyalar, Belgeler, ...) draws its filters with this one panel.
 */
export function FiltrePaneli({ gruplar, onDegis, onTemizle, ek }: Ortak & { /** What the list bar hands the sheet: sort, view, the screen's own switches. */ ek?: ReactNode }) {
  const dar = useDar();
  const [acik, setAcik] = useState(false);
  const dugme = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const kimlik = useId();
  const [arama, setArama] = useState<Record<string, string>>({});
  const sayi = etkinFiltreler(gruplar).length;

  function kapat() {
    setAcik(false);
    dugme.current?.focus();
  }

  useEffect(() => {
    if (!acik) return;
    panel.current?.focus();
    const tus = (e: KeyboardEvent) => {
      if (e.key === "Tab" && panel.current && dar) odagiSinirla(e, panel.current);
      if (e.key !== "Escape" || e.defaultPrevented) return;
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
  }, [acik, dar]);

  function secenekSatiri(s: Secenek, i: number, g: FiltreGrubu) {
    const id = `${kimlik}-${g.id}-${i}`;
    return (
      <div key={s.deger} className={`dl2-sec${s.adet === 0 ? " dl2-sifir" : ""}`}>
        <input id={id} type="checkbox" checked={g.secili.includes(s.deger)} onChange={() => onDegis(g.id, degistir(g.secili, s.deger))} />
        {g.tonlu ? <span className={`dl2-nokta dl2-d-${durumTonu(s.deger)}`} /> : null}
        <label htmlFor={id} className="dl2-sec-ad">{s.etiket ?? s.deger}</label>
        <span className={`dl2-n${s.adet === 0 ? " dl2-sifir" : ""}`}>{s.adet}</span>
      </div>
    );
  }

  return (
    <div className="dl2-suzgec">
      <button ref={dugme} type="button" className="btn dl2-ac" aria-label={sayi > 0 ? `Filtre · ${sayi}` : "Filtre"} aria-haspopup="dialog" aria-controls={acik ? kimlik : undefined} aria-expanded={acik} onClick={() => setAcik((a) => !a)}>
        <Ikon ad="filtre" />
        Filtre{sayi > 0 ? <span className="lc-adet" aria-hidden="true">{sayi}</span> : null}
      </button>
      {acik ? (
        <>
          <div className="dl2-perde" aria-hidden="true" />
          <div id={kimlik} ref={panel} className="dl2-panel" role="dialog" aria-modal={dar || undefined} aria-label="Filtre" tabIndex={-1}>
            <div className="dl2-panel-ic">
              {ek ? <div className="dl2-ek" role="group" aria-label="Görünüm ve sıra">{gruplar.some((g) => g.secenekler.length > 0) ? <span className="dl2-bolum">Görünüm ve sıra</span> : null}{ek}</div> : null}
              {ek && gruplar.some((g) => g.secenekler.length > 0) ? <span className="dl2-bolum dl2-bolum-suzgec">Süzgeçler</span> : null}
              {gruplar.map((g) => {
                if (g.secenekler.length === 0) return null;
                const q = (arama[g.id] ?? "").trim().toLocaleLowerCase("tr");
                // a search narrows the long list but never hides what is already chosen
                const gorunur = (s: Secenek): boolean => q === "" || g.secili.includes(s.deger) || (s.etiket ?? s.deger).toLocaleLowerCase("tr").includes(q);
                return (
                  <fieldset key={g.id} className="dl2-grup">
                    <legend>{g.ad}</legend>
                    {g.aciklama ? <p className="small muted dl2-grup-not">{g.aciklama}</p> : null}
                    {g.aranabilir ? <input className="input dl2-grup-ara" type="search" placeholder={`${g.ad} ara`} aria-label={`${g.ad} ara`} value={arama[g.id] ?? ""} onChange={(e) => setArama({ ...arama, [g.id]: e.target.value })} /> : null}
                    <div className={g.aranabilir ? "dl2-grup-liste" : undefined}>
                      {q && !g.secenekler.some(gorunur) && <p className="dl2-yok" role="status">Eşleşen seçenek yok.</p>}
                      {g.secenekler.map((s, i) => (gorunur(s) ? secenekSatiri(s, i, g) : null))}
                    </div>
                  </fieldset>
                );
              })}
            </div>
            <div className="dl2-panel-alt">
              <button type="button" className="btn" disabled={sayi === 0} onClick={onTemizle}>Temizle</button>
              <button type="button" className="btn primary" onClick={kapat}>Kapat</button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
