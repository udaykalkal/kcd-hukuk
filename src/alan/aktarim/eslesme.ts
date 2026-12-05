import { baslikNorm } from "../../cekirdek/metin";
import type { Kayit } from "./tip";

/** The words of the company kind and its joining words: left out when a name is compared by its whole words. */
const KUYRUK = new Set(["a", "s", "as", "ltd", "sti", "limited", "sirketi", "anonim", "san", "sanayi", "sanayii", "tic", "ticaret", "ve", "co", "inc"]);

/** A name without its company kind, folded: two names that agree here may be one client. */
export const temizAd = (ad: string): string => sozcukler(ad).join(" ");

export const sozcukler = (ad: string): string[] => baslikNorm(ad).toLowerCase().split(" ").filter((w) => w !== "" && !KUYRUK.has(w));

const icerir = (uzun: readonly string[], kisa: readonly string[]): boolean => {
  for (let i = 0; i + kisa.length <= uzun.length; i++) if (kisa.every((w, j) => uzun[i + j] === w)) return true;
  return false;
};

/**
 * The weaker match of a typed name to a müvekkil: the name (folded, company kind left out) is a whole-word part of the name or of
 * one of the other names of the müvekkil ("Haksan" of "Haksan Otomotiv San. ve Tic. A.Ş."). Every müvekkil it fits is returned.
 */
export function kismiIndeksiKur(muvekkiller: readonly Kayit[]): (ad: string) => { id: string; ad: string }[] {
  const liste = muvekkiller.map((m) => ({ id: m.id, ad: typeof m.ad === "string" ? m.ad : "", adlar: [m.ad, ...(Array.isArray(m.adListesi) ? m.adListesi : []), ...(Array.isArray(m.digerAdlar) ? m.digerAdlar : [])].filter((x): x is string => typeof x === "string" && x !== "").map(sozcukler) }));
  return (ad) => {
    const t = sozcukler(ad);
    if (t.join("").length < 3) return [];
    return liste.filter((m) => m.adlar.some((w) => icerir(w, t))).map((m) => ({ id: m.id, ad: m.ad }));
  };
}

/**
 * The loosest match of a typed name: at least two words, each of at least three letters, and EVERY one is a whole word of the name (or
 * of another name) of the müvekkil, in any order and with other words between ("Ahmed Ashhab" of "Ahmed Nael Jawdat Ashhab").
 */
export function kelimeIndeksiKur(muvekkiller: readonly Kayit[]): (ad: string) => { id: string; ad: string }[] {
  const liste = muvekkiller.map((m) => ({ id: m.id, ad: typeof m.ad === "string" ? m.ad : "", adlar: [m.ad, ...(Array.isArray(m.adListesi) ? m.adListesi : []), ...(Array.isArray(m.digerAdlar) ? m.digerAdlar : [])].filter((x): x is string => typeof x === "string" && x !== "").map((x) => new Set(sozcukler(x))) }));
  return (ad) => {
    const t = [...new Set(sozcukler(ad))];
    if (t.length < 2 || t.some((w) => w.length < 3)) return [];
    return liste.filter((m) => m.adlar.some((k) => t.every((w) => k.has(w)))).map((m) => ({ id: m.id, ad: m.ad }));
  };
}

/** Müvekkil pairs whose cleaned names are equal, or one begins (whole words) with the other: possible duplicates. */
export function adCiftleri(muvekkiller: readonly { id: string; ad: string }[]): [{ id: string; ad: string }, { id: string; ad: string }][] {
  const l = muvekkiller.map((m) => ({ id: m.id, ad: m.ad, w: sozcukler(m.ad) })).filter((m) => m.w.length > 0 && m.w.join("").length >= 3);
  const kova = new Map<string, typeof l>();
  for (const m of l) kova.set(m.w[0] ?? "", [...(kova.get(m.w[0] ?? "") ?? []), m]);
  const cikti: [{ id: string; ad: string }, { id: string; ad: string }][] = [];
  for (const grup of kova.values()) {
    for (let i = 0; i < grup.length; i++) {
      for (let j = i + 1; j < grup.length; j++) {
        const a = grup[i];
        const b = grup[j];
        if (!a || !b) continue;
        const kisa = a.w.length <= b.w.length ? a.w : b.w;
        const uzun = a.w.length <= b.w.length ? b.w : a.w;
        if (kisa.every((w, k) => uzun[k] === w)) cikti.push([{ id: a.id, ad: a.ad }, { id: b.id, ad: b.ad }]);
      }
    }
  }
  return cikti;
}
