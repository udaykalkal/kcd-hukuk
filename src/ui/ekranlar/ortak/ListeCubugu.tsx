import { useEffect, useRef, type ReactNode } from "react";
import { Ikon } from "../../app/Ikon";

const yazIsleyen = (hedef: EventTarget | null): boolean =>
  hedef instanceof HTMLElement && (hedef.isContentEditable || ["input", "textarea", "select"].includes(hedef.localName));

export interface GorunumSecenegi {
  id: string;
  ad: string;
}

/**
 * The bar over every list of records (Dosyalar, Belgeler, the Müvekkil page's lists): a search box, the "Filtreler" button
 * (`filtre`), a sort drop-down, anything screen-specific (`ekstra`), the count, and under them the saved views as chips.
 * The chips of the active filters go right under it (`FiltreCipleri`), drawn by the screen.
 */
export function ListeCubugu({
  yerTutucu,
  aramaAdi,
  sorgu,
  onSorgu,
  filtre,
  sira,
  ekstra,
  say,
  gorunumler = [],
  gorunum = "",
  onGorunum = () => undefined,
}: {
  yerTutucu: string;
  aramaAdi: string;
  sorgu: string;
  onSorgu: (s: string) => void;
  filtre?: ReactNode;
  sira?: { deger: string; secenekler: readonly GorunumSecenegi[]; onDegis: (id: string) => void };
  ekstra?: ReactNode;
  say: string;
  gorunumler?: readonly GorunumSecenegi[];
  gorunum?: string;
  onGorunum?: (id: string) => void;
}) {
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
  return (
    <div className="dl2-ust">
      <div className="dl2-arac">
        <div className="input-icon dl2-q">
          <Ikon ad="search" />
          <input ref={ara} className="input" type="search" placeholder={yerTutucu} aria-label={aramaAdi} value={sorgu} onChange={(e) => onSorgu(e.target.value)} />
        </div>
        {filtre}
        {sira ? (
          <select className="select dl2-sira" aria-label="Sırala" value={sira.deger} onChange={(e) => sira.onDegis(e.target.value)}>
            {sira.secenekler.map((s) => (
              <option key={s.id} value={s.id}>{s.ad}</option>
            ))}
          </select>
        ) : null}
        {ekstra}
        <span className="grow" />
        <span className="small faint num dl2-say" role="status">{say}</span>
      </div>
      {gorunumler.length > 0 ? (
        <div className="dl2-gorler" role="group" aria-label="Görünümler">
          {gorunumler.map((g) => (
            <button key={g.id} type="button" className="chip lg dl2-gor" aria-pressed={gorunum === g.id} onClick={() => onGorunum(g.id)}>{g.ad}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
