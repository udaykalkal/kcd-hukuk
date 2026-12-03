import { Fragment, type ReactNode } from "react";

/** A court file number as the lists write it ("2025/39 E.", "2026/412 K."): kept whole, never cut between its number and its letter. */
const ESAS = /\d{1,4}\/\d+\s+(?:[A-ZÇĞİÖŞÜ]\.){1,3}/g;

function esasSar(parca: string): ReactNode {
  const cikti: ReactNode[] = [];
  let son = 0;
  for (const m of parca.matchAll(ESAS)) {
    const i = m.index ?? 0;
    if (i > son) cikti.push(parca.slice(son, i));
    cikti.push(<span key={i} className="mt-es">{m[0]}</span>);
    son = i + m[0].length;
  }
  if (cikti.length === 0) return parca;
  if (son < parca.length) cikti.push(parca.slice(son));
  return cikti;
}

/**
 * A meta line of a row ("Görev · Borsan CNC – Deneme · 2025/39 E."): its parts are separated by " · ". A wrapped line never starts
 * with the dot (each dot stays glued to the part before it) and a court file number stays whole. The text is exactly the
 * string given, so a screen reader and a search read it as written.
 */
export function MetaSatiri({ metin }: { metin: string }) {
  const parcalar = metin.split(" · ");
  if (parcalar.length === 1) return <>{esasSar(metin)}</>;
  return (
    <>
      {parcalar.map((p, i) => (
        <Fragment key={i}>
          {i > 0 ? " " : null}
          {esasSar(p)}
          {i < parcalar.length - 1 ? <span className="mt-ay"> ·</span> : null}
        </Fragment>
      ))}
    </>
  );
}
