import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import type { AnlasmaSatiri } from "../../../alan/gelir/sorgular";

export const ANLASMA_SUZGECLERI = [
  { id: "tumu", ad: "Tümü" },
  { id: "gecikmis", ad: "Gecikmiş" },
  { id: "acik", ad: "Açık" },
  { id: "biten", ad: "Biten" },
] as const;
export type AnlasmaSuzgeci = (typeof ANLASMA_SUZGECLERI)[number]["id"];

/** An agreement is finished when every instalment is paid (or the paid share is the whole); late when one is past its day. */
export function anlasmaBittiMi(a: AnlasmaSatiri): boolean {
  return a.odenenOran >= 100 || (a.taksitler.length > 0 && a.taksitler.every((t) => t.durum === "Ödendi"));
}
export const anlasmaGecikmisMi = (a: AnlasmaSatiri): boolean => !anlasmaBittiMi(a) && a.taksitler.some((t) => t.durum === "Gecikti");

const fold = (s: string): string => s.toLocaleLowerCase("tr");

/** The agreements a search and one of the four views show. "Açık" is every agreement not finished, the late ones included. */
export function anlasmaSuz<T extends AnlasmaSatiri & { muvekkil?: string }>(liste: readonly T[], sorgu: string, suzgec: AnlasmaSuzgeci, ad: (muvekkilNo: string) => string = () => ""): T[] {
  const q = fold(sorgu.trim());
  return liste.filter((a) => {
    if (suzgec === "biten" && !anlasmaBittiMi(a)) return false;
    if (suzgec === "acik" && anlasmaBittiMi(a)) return false;
    if (suzgec === "gecikmis" && !anlasmaGecikmisMi(a)) return false;
    return q === "" || fold([a.kayitNo, a.muvekkilNo, a.muvekkil ?? "", ad(a.muvekkilNo), gorunenTaraf(ad(a.muvekkilNo)), a.tur].join(" ")).includes(q);
  });
}

/** Totals of what is shown, in kuruş: the agreed sum, what instalments paid, and what remains. */
export function anlasmaToplami(liste: readonly AnlasmaSatiri[]): { adet: number; tutar: number; odenen: number; kalan: number } {
  const tutar = liste.reduce((s, a) => s + a.tutar, 0);
  const odenen = liste.reduce((s, a) => s + a.taksitler.filter((t) => t.durum === "Ödendi").reduce((x, t) => x + t.tutar, 0), 0);
  return { adet: liste.length, tutar, odenen, kalan: tutar - odenen };
}
