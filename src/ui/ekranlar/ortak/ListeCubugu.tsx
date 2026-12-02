import { useEffect, useRef, type ReactNode } from "react";
import { Ikon } from "../../app/Ikon";
import { useDar } from "../../kancalar/useDar";
import { MenuBasligi, MenuSatiri } from "../../ds";
import { AcilirMenu } from "./AcilirMenu";
import { FiltrePaneli } from "./FiltrePaneli";

const yazIsleyen = (hedef: EventTarget | null): boolean =>
  hedef instanceof HTMLElement && (hedef.isContentEditable || ["input", "textarea", "select"].includes(hedef.localName));

export interface GorunumSecenegi {
  id: string;
  ad: string;
}

/**
 * The one line over every list of records (Dosyalar, Müvekkiller, Belgeler, Mali tables, the Müvekkil page's lists;
 *): a filled search field, the quick views as a segmented control, ONE "Filtre" button and
 * the count. The sort, the view switch and anything screen-specific (`ekstra`) live in the Filtre sheet with the filter
 * groups; `yaninda` is what must stay on the line (the Mali period). On a phone the quick views move into the sheet too.
 * `filtre` draws the screen's filter panel around what the bar hands it; without one the bar draws a panel of its own.
 */
export function ListeCubugu({
  yerTutucu,
  aramaAdi,
  sorgu,
  onSorgu,
  filtre,
  sira,
  ekstra,
  yaninda,
  say,
  gorunumler = [],
  gorunum = "",
  onGorunum = () => undefined,
}: {
  yerTutucu: string;
  aramaAdi: string;
  sorgu: string;
  onSorgu: (s: string) => void;
  filtre?: (ek: ReactNode) => ReactNode;
  sira?: { deger: string; secenekler: readonly GorunumSecenegi[]; onDegis: (id: string) => void };
  ekstra?: ReactNode;
  yaninda?: ReactNode;
  say: string;
  gorunumler?: readonly GorunumSecenegi[];
  gorunum?: string;
  onGorunum?: (id: string) => void;
}) {
  const dar = useDar();
  const ara = useRef<HTMLInputElement>(null);
  // "/" jumps to the search box from anywhere on the page except a field being typed in
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || yazIsleyen(e.target)) return;
      e.preventDefault();
      ara.current?.focus();
    };
    document.addEventListener("keydown", tus);
    return () => document.removeEventListener("keydown", tus);
  }, []);
  const gorler = (sinif: string) =>
    gorunumler.length > 1 ? (
      <div className={`seg ${sinif}`} role="group" aria-label="Görünümler">
        {gorunumler.map((g) => (
          <button key={g.id} type="button" aria-pressed={gorunum === g.id} onClick={() => onGorunum(g.id)}>{g.ad}</button>
        ))}
      </div>
    ) : null;
  // "Sırala: …" is a menu of the agreed look (`pencereler/menuler.png`), never a native select: the chosen way is ticked
  // a screen may still name its options "Sırala: Kolon": the menu says the word once, in its title
  const siraAdlari = sira?.secenekler.map((x) => ({ ...x, ad: x.ad.replace(/^Sırala:\s*/, "") })) ?? [];
  const siraAdi = siraAdlari.find((x) => x.id === sira?.deger)?.ad ?? "";
  const sirala = sira ? (
    <AcilirMenu etiket={`Sırala: ${siraAdi}`} ad="Sırala" baslik="Sırala" sinif="btn acilir lc-sira">
      {(kapat) => (
        <>
          <MenuBasligi>Sırala</MenuBasligi>
          {siraAdlari.map((s) => (
            <MenuSatiri key={s.id} ad={s.ad} ikon="alignL" ton="grey" secili={sira.deger === s.id} onClick={() => { sira.onDegis(s.id); kapat(); }} />
          ))}
        </>
      )}
    </AcilirMenu>
  ) : null;
  // on a phone the sheet carries the views and the sort; on a wide screen they stay on the bar, each drawn once (2.16)
  const ek = dar ? (sira || ekstra || gorunumler.length > 1 ? <>{gorler("lc-gor-sayfa")}{sirala}{ekstra}</> : null) : ekstra ?? null;
  return (
    <div className="lc">
      <div className="input-icon lc-q">
        <Ikon ad="search" />
        <input ref={ara} className="input" type="search" placeholder={yerTutucu} aria-label={aramaAdi} value={sorgu} onChange={(e) => onSorgu(e.target.value)} />
      {sorgu && <button type="button" className="btn ghost sm lc-temizle" aria-label="Arama metnini temizle" onClick={()=>{onSorgu("");ara.current?.focus();}}>Temizle</button>}
      </div>
      {dar ? null : gorler("lc-gor")}
      {dar ? null : sirala}
      {yaninda}
      {filtre ? filtre(ek) : ek ? <FiltrePaneli gruplar={[]} onDegis={() => undefined} onTemizle={() => undefined} ek={ek} /> : null}
      <span className="lc-say num" role="status">{say}</span>
    </div>
  );
}
