import { secimBaglami, type Paragraf, type Secim } from "../../../alan/belge/sorgular";

/**
 * The text the selection request carries as `secim` (document text: the request builder fences it, it is never part of the
 * question). The selected WORDS are marked as the selection, the words of the same paragraph before and after them and the
 * paragraphs around count as neighbours; with `tumBelge` the whole paper goes with the selection marked.
 * `secim` must already be fixed to the paper (`secimDuzelt`).
 */
export function secimBaglamiKur(par: readonly Paragraf[], secim: Secim, eski: string, tumBelge: boolean): string {
  const ilk = par[secim.bas.p];
  const son = par[secim.son.p];
  if (!ilk || !son) return eski;
  const bas = ilk.metin.slice(0, secim.bas.o).trim();
  const sonu = son.metin.slice(secim.son.o).trim();
  const bolum = (id: string, metin: string): Paragraf => ({ ...ilk, id, metin });
  const dizi: Paragraf[] = [
    ...par.slice(0, secim.bas.p),
    ...(bas ? [bolum("__bas", bas)] : []),
    bolum("__secim", eski),
    ...(sonu ? [bolum("__son", sonu)] : []),
    ...par.slice(secim.son.p + 1),
  ];
  return secimBaglami(dizi, ["__secim"], { tumBelge }) || eski;
}
