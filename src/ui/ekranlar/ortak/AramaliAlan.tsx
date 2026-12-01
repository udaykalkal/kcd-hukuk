import { AramaliSecim, type SecimSecenegi } from "../../ds";

/**
 * A form's long pick (clients, files): a label and the shared searchable picker. It starts on the record given (or on
 * nothing) and never on the first of the list; typing narrows, Enter chooses the lit row.
 */
export function AramaliAlan({ id, etiket, bos, secenekler, deger, onDegis, kodluYaz = false }: { id: string; etiket: string; /** The grey words of the empty field. */ bos: string; secenekler: readonly SecimSecenegi[]; deger: string; onDegis: (v: string) => void; /** Write the code first in the closed field ("D-0001 · Kurgu Ltd"): for files. */ kodluYaz?: boolean }) {
  return (
    <>
      <label className="small" htmlFor={id}>{etiket}</label>
      <AramaliSecim id={id} etiket={etiket} yerTutucu={bos} secenekler={secenekler} deger={deger} onDegis={onDegis} {...(kodluYaz ? { gorunenAd: (x: SecimSecenegi) => (x.kod ? `${x.kod} · ${x.ad}` : x.ad) } : {})} />
    </>
  );
}
