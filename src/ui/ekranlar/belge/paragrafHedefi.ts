import { adliYer, type AdliYer } from "../../../alan/asistan/sorgular";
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
