/** Find and replace in the paper. Pure: places are found with Turkish letter rules and replaced in one pass. */
import { metinEkle, type BicimliParagraf, type Secim } from "./bicim";

export interface Eslesme {
  /** Index of the paragraph. */
  p: number;
  bas: number;
  son: number;
}

/** Small letters one by one, so every place keeps its offset. İ gives i and I gives ı. */
const kucuk = (s: string) => Array.from({ length: s.length }, (_, i) => {
  const c = s[i]!;
  const k = c.toLocaleLowerCase("tr");
  return k.length === 1 ? k : c;
}).join("");

export function bul(paragraflar: readonly { metin: string }[], aranan: string): Eslesme[] {
  const a = kucuk(aranan);
  if (a === "") return [];
  return paragraflar.flatMap((par, p) => {
    const m = kucuk(par.metin);
    const yerler: Eslesme[] = [];
    for (let i = m.indexOf(a); i >= 0; i = m.indexOf(a, i + a.length)) yerler.push({ p, bas: i, son: i + a.length });
    return yerler;
  });
}

const buyuk = (s: string) => s.toLocaleUpperCase("tr");
const tamamiKucuk = (s: string) => s === s.toLocaleLowerCase("tr");

/** What is written over one found place. Capitals are carried over only when the lawyer typed neither side with any. */
export function yerineGelen(bulunan: string, aranan: string, yeni: string): string {
  if (!tamamiKucuk(aranan) || !tamamiKucuk(yeni) || yeni === "") return yeni;
  const harfler = bulunan.replace(/[^\p{L}]/gu, "");
  if (harfler.length > 1 && harfler === buyuk(harfler)) return buyuk(yeni);
  const ilk = harfler[0];
  if (ilk && bulunan.startsWith(ilk) && ilk === buyuk(ilk)) return buyuk(yeni[0]!) + yeni.slice(1);
  return yeni;
}

/** The paragraphs with the given places replaced, and where the caret belongs: after the first of them. null: nothing to do. */
export function degistirilmis<P extends BicimliParagraf>(paragraflar: readonly P[], yerler: readonly Eslesme[], aranan: string, yeni: string): { par: P[]; secim: Secim } | null {
  if (yerler.length === 0) return null;
  let par = [...paragraflar];
  let secim: Secim | null = null;
  // from the last place back, so the places before it keep their offsets
  for (const y of [...yerler].sort((a, b) => b.p - a.p || b.bas - a.bas)) {
    const bulunan = par[y.p]?.metin.slice(y.bas, y.son);
    if (!bulunan) continue;
    const gelen = yerineGelen(bulunan, aranan, yeni);
    // the new words go in after the old ones' first letter, so they carry its marks; that letter is then taken out
    const yazili = metinEkle(par, { bas: { p: y.p, o: y.bas + 1 }, son: { p: y.p, o: y.son } }, gelen);
    par = metinEkle(yazili.par, { bas: { p: y.p, o: y.bas }, son: { p: y.p, o: y.bas + 1 } }, "").par;
    const son = { p: y.p, o: y.bas + gelen.length };
    secim = { bas: son, son };
  }
  return secim ? { par, secim } : null;
}
