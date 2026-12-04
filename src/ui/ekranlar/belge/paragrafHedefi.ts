import { adliParagraf } from "../../../alan/asistan/sorgular";
import { paragrafNolari } from "./paragrafNo";
import type { OneriHedefi } from "./sohbetDurum";

/**
 * "3. paragrafı kısalt" with nothing selected: the open paper as if that paragraph were selected, so it is what is edited and
 * what "Taslağa uygula" replaces. Numbered as the review cards number them (empty lines do not count). A selection the lawyer
 * made wins; two paragraphs, an unknown number or no number leave the context as it was. Pure.
 */
export function adliParagrafBaglami<T extends { secilen: string; hedef: OneriHedefi; paragraflar?: readonly { id: string; metin: string }[] }>(b: T, yazi: string): T {
  const ad = b.secilen ? null : adliParagraf(yazi);
  if (ad === null) return b;
  const par = b.paragraflar ?? [];
  const nolar = paragrafNolari(par);
  const id = (ad === "son" ? nolar.at(-1) : nolar[ad - 1])?.id;
  const p = par.findIndex((x) => x.id === id);
  const metin = par[p]?.metin;
  if (!id || metin === undefined) return b;
  return { ...b, secilen: metin, hedef: { ...b.hedef, secim: { bas: { p, o: 0 }, son: { p, o: metin.length } } } };
}
