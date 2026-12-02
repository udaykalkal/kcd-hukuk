import { useEffect, useState } from "react";
import { Segment, type SegmentSecenegi } from "../../ds";
import { AcilirMenu, MenuOgesi } from "../ortak/AcilirMenu";

/** On a phone this many tabs stay in the row; the rest are under "Diğer". */
const TELEFONDA = 4;

const dar = (): boolean => typeof matchMedia === "function" && matchMedia("(max-width: 599px)").matches;

/** The tabs that stay in the row: the first ones, and always the chosen one (it takes the last place when it is among the rest). */
export function gorunenSekmeler<T extends { id: string }>(hepsi: readonly T[], deger: string, sayi: number): { gorunen: T[]; digerleri: T[] } {
  if (hepsi.length <= sayi) return { gorunen: [...hepsi], digerleri: [] };
  const ilk = hepsi.slice(0, sayi);
  const secili = hepsi.find((s) => s.id === deger);
  const gorunen = secili && !ilk.includes(secili) ? [...hepsi.slice(0, sayi - 1), secili] : ilk;
  return { gorunen, digerleri: hepsi.filter((s) => !gorunen.includes(s)) };
}

/**
 * The tabs of a dosya (and of a müvekkil). On a desktop all of them sit in one row. On a phone the row shows the first four and one last
 * "Diğer ▾" that lists the rest, so no tab is cut at the edge; the chosen tab is always in the row.
 */
export function DosyaSekmeleri({ etiket = "Dosya sekmeleri", telefonda = TELEFONDA, secenekler, deger, onDegis }: { etiket?: string; /** How many tabs stay in the row on a phone. */ telefonda?: number; secenekler: readonly SegmentSecenegi[]; deger: string; onDegis: (id: string) => void }) {
  const [telefon, setTelefon] = useState(dar);
  useEffect(() => {
    if (typeof matchMedia !== "function") return undefined;
    const m = matchMedia("(max-width: 599px)");
    const al = () => setTelefon(m.matches);
    m.addEventListener?.("change", al);
    return () => m.removeEventListener?.("change", al);
  }, []);
  const { gorunen, digerleri } = gorunenSekmeler(secenekler, deger, telefon ? telefonda : secenekler.length);
  return (
    <div className="dy-sekme-sira">
      <Segment etiket={etiket} secenekler={gorunen} deger={deger} onDegis={onDegis} />
      {digerleri.length ? (
        <AcilirMenu etiket="Diğer ▾" sinif="btn ghost dy-diger" baslik="Diğer sekmeler">
          {(kapat) => digerleri.map((s) => (
            <MenuOgesi key={s.id} ikon="chevR" onClick={() => { kapat(); onDegis(s.id); }}>{s.sayi ? `${s.ad} (${s.sayi})` : s.ad}</MenuOgesi>
          ))}
        </AcilirMenu>
      ) : null}
    </div>
  );
}
