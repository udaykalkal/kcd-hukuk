import { adliYer, type AdliYer } from "../../../alan/asistan/sorgular";
import { katla } from "../../../cekirdek/katla";
import { bolumBul } from "../../../alan/belge/sorgular";
import { paragrafNolari } from "./paragrafNo";
import type { OneriHedefi } from "./sohbetDurum";

type Paragraflar = readonly { id: string; metin: string }[];

/** First and last paragraph of the numbers named, numbered as the review cards number them (empty lines do not count). */
function numaraAraligi(par: Paragraflar, yer: Exclude<AdliYer, { tur: "bolum" }>): { bas: number; son: number } | null {
  const nolar = paragrafNolari(par);
  const n = nolar.length;
  let adlar: number[];
  if (yer.tur === "uc") {
    if (yer.adet < 1 || yer.adet > n) return null;
    adlar = yer.bastan ? [1, yer.adet] : [n - yer.adet + 1, n];
  } else {
    adlar = [...new Set(yer.liste.map((x) => (x === "son" ? n : x)))];
    if (adlar.some((x) => x < 1 || x > n)) return null;
  }
  const ilk = Math.min(...adlar);
  const sonuncu = Math.max(...adlar);
  // paragraphs apart from each other are not one piece of the paper: nothing is guessed between them
  if (yer.tur === "paragraf" && !yer.arasi && sonuncu - ilk + 1 !== adlar.length) return null;
  const sira = (no: number) => par.findIndex((x) => x.id === nolar[no - 1]?.id);
  return { bas: sira(ilk), son: sira(sonuncu) };
}

/**
 * "3. paragrafı kısalt", "2. ve 3. paragrafı birleştir", "sonuç ve isteme faizi ekle" with nothing selected: the open paper as if
 * those words were selected, so they are what is edited and what "Taslağa uygula" replaces. A selection the lawyer made wins; a
 * number or a section the paper does not have leaves the context as it was. Pure.
 */
export function adliParagrafBaglami<T extends { secilen: string; hedef: OneriHedefi; paragraflar?: Paragraflar }>(b: T, yazi: string): T {
  const yer = b.secilen ? null : adliYer(yazi);
  if (!yer) return b;
  const par = b.paragraflar ?? [];
  const aralik = yer.tur === "bolum" ? bolumBul(par.map((p) => p.metin), yer.bolum) : numaraAraligi(par, yer);
  if (!aralik) return b;
  const { bas, son } = aralik;
  const metinler = par.slice(bas, son + 1).map((p) => p.metin);
  return { ...b, secilen: metinler.join("\n"), hedef: { ...b.hedef, secim: { bas: { p: bas, o: 0 }, son: { p: son, o: (metinler.at(-1) as string).length } } } };
}

/** A longer paper is not rewritten whole: the answer would be cut short. */
export const TUM_AZAMI = 24_000;

/**
 * The paper an edit is asked of: the selected words, else the paragraph or section the sentence names, else (2.32) the whole
 * paper, marked `tum`. A sentence that names a paragraph the paper does not have, an empty sentence and a very long paper
 * keep nothing selected, so the lawyer is asked to choose.
 */
export function duzenlemeBaglami<T extends { secilen: string; hedef: OneriHedefi; paragraflar?: Paragraflar }>(b: T, yazi: string): T & { tum?: true } {
  const adli = adliParagrafBaglami(b, yazi);
  if (adli.secilen || !yazi.trim() || adliYer(yazi) || katla(yazi).includes("paragraf")) return adli;
  const par = b.paragraflar ?? [];
  const metin = par.map((p) => p.metin).join("\n");
  if (!metin.trim() || metin.length > TUM_AZAMI) return adli;
  const son = par.length - 1;
  return { ...b, secilen: metin, tum: true, hedef: { ...b.hedef, secim: { bas: { p: 0, o: 0 }, son: { p: son, o: (par[son] as { metin: string }).metin.length } } } };
}

// a request that is meant to leave less paper than there was
const KISALTAN = /kisalt|sil|cikar|kaldir|sadelestir|toparla/;
const duz = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * What a whole-paper answer really changes: only those paragraphs are shown and replaced, so every other paragraph keeps its
 * layout. "ayni": nothing differs. null: the answer is too small to be the paper, so it never replaces it. Pure.
 */
export function tamDegisiklik(par: Paragraflar, yeni: string, istek: string): { metin: string; once: string; secim: OneriHedefi["secim"] } | "ayni" | null {
  const eski = par.map((p, i) => ({ i, m: p.metin })).filter((p) => p.m.trim());
  const satir = yeni.split(/\r\n|\r|\n/).filter((s) => s.trim());
  if (!eski.length || !satir.length) return null;
  const uzunluk = (l: readonly string[]) => l.reduce((t, s) => t + duz(s).length, 0);
  if (uzunluk(satir) < uzunluk(eski.map((p) => p.m)) * (KISALTAN.test(katla(istek)) ? 0.2 : 0.6)) return null;
  const ayni = (i: number, j: number) => duz((eski[i] as { m: string }).m) === duz(satir[j] as string);
  const enAz = Math.min(eski.length, satir.length);
  let bas = 0;
  while (bas < enAz && ayni(bas, bas)) bas++;
  if (bas === eski.length && bas === satir.length) return "ayni";
  let son = 0;
  while (son < enAz - bas && ayni(eski.length - 1 - son, satir.length - 1 - son)) son++;
  // something added or only taken out still needs one paragraph on each side to be put over
  if (eski.length - bas - son < 1 || satir.length - bas - son < 1) {
    if (bas > 0) bas--;
    else son--;
  }
  const ilk = (eski[bas] as { i: number }).i;
  const sonuncu = (eski[eski.length - 1 - son] as { i: number }).i;
  return {
    metin: satir.slice(bas, satir.length - son).join("\n"),
    once: par.slice(ilk, sonuncu + 1).map((p) => p.metin).join("\n"),
    secim: { bas: { p: ilk, o: 0 }, son: { p: sonuncu, o: (par[sonuncu] as { metin: string }).metin.length } },
  };
}
