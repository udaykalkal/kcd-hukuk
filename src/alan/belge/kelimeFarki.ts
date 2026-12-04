/**
 * Word-by-word difference of a text and its proposed new wording, for reading before "Uygula". Pure and deterministic;
 * it only marks what to show and never changes what is applied.
 */
export interface FarkParcasi {
  tur: "ayni" | "cikan" | "giren";
  metin: string;
}

interface Soz {
  /** What is compared: the word, number or sign itself. */
  ad: string;
  /** The same with the space that follows it. */
  metin: string;
}

/** A word with its apostrophe suffix, a figure or date as one piece, or a single sign. */
const SOZ = /(\p{L}[\p{L}\p{M}]*(?:['’]\p{L}+)*|\p{N}+(?:[.,/:]\p{N}+)*(?:['’]\p{L}+)*|\S)(\s*)/gu;
/** Above this many cells the table is not built: marking such a pair would help nobody and would stall the page. */
const EN_COK = 4_000_000;
/** At least this share of one side's words must survive, else it is a new text and is read as such. */
const ORTAK_PAY = 0.5;

const sozler = (metin: string): Soz[] => Array.from(metin.trim().matchAll(SOZ), (m) => ({ ad: m[1]!, metin: m[0] }));
const sozcukMu = (s: Soz) => /[\p{L}\p{N}]/u.test(s.ad);

type Adim = { tur: FarkParcasi["tur"]; soz: Soz };

function adimlar(a: Soz[], b: Soz[]): Adim[] | null {
  let bas = 0;
  while (bas < a.length && bas < b.length && a[bas]!.ad === b[bas]!.ad) bas++;
  let son = 0;
  while (son < a.length - bas && son < b.length - bas && a[a.length - 1 - son]!.ad === b[b.length - 1 - son]!.ad) son++;
  const x = a.slice(bas, a.length - son), y = b.slice(bas, b.length - son);
  const n = x.length, m = y.length;
  if (n * m > EN_COK) return null;
  // longest common run of words, filled from the end so the walk below goes forward
  const t = new Int32Array((n + 1) * (m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      t[i * (m + 1) + j] = x[i]!.ad === y[j]!.ad ? t[(i + 1) * (m + 1) + j + 1]! + 1 : Math.max(t[(i + 1) * (m + 1) + j]!, t[i * (m + 1) + j + 1]!);
    }
  }
  const orta: Adim[] = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && x[i]!.ad === y[j]!.ad) { orta.push({ tur: "ayni", soz: y[j]! }); i++; j++; }
    else if (i < n && (j >= m || t[(i + 1) * (m + 1) + j]! >= t[i * (m + 1) + j + 1]!)) orta.push({ tur: "cikan", soz: x[i++]! });
    else orta.push({ tur: "giren", soz: y[j++]! });
  }
  return [
    ...b.slice(0, bas).map((soz): Adim => ({ tur: "ayni", soz })),
    ...orta,
    ...b.slice(b.length - son).map((soz): Adim => ({ tur: "ayni", soz })),
  ];
}

/** null: nothing to compare, or so much is new that the two texts are better read one after the other. */
export function kelimeFarki(once: string, sonra: string): FarkParcasi[] | null {
  const a = sozler(once), b = sozler(sonra);
  if (a.length === 0 || b.length === 0) return null;
  const yol = adimlar(a, b);
  if (!yol) return null;
  const ortak = yol.filter((s) => s.tur === "ayni" && sozcukMu(s.soz)).length;
  const pay = (l: Soz[]) => ortak / Math.max(1, l.filter(sozcukMu).length);
  if (Math.max(pay(a), pay(b)) < ORTAK_PAY) return null;

  // changes standing next to each other are shown together: all that goes out, then all that comes in
  const sonuc: FarkParcasi[] = [];
  let ayni = "", cikan = "", giren = "";
  const degisikligiYaz = () => {
    if (cikan) sonuc.push({ tur: "cikan", metin: cikan });
    if (giren) sonuc.push({ tur: "giren", metin: giren });
    cikan = ""; giren = "";
  };
  for (const s of yol) {
    if (s.tur === "ayni") {
      degisikligiYaz();
      ayni += s.soz.metin;
      continue;
    }
    if (ayni) { sonuc.push({ tur: "ayni", metin: ayni }); ayni = ""; }
    if (s.tur === "cikan") cikan += s.soz.metin;
    else giren += s.soz.metin;
  }
  degisikligiYaz();
  if (ayni) sonuc.push({ tur: "ayni", metin: ayni });
  return sonuc;
}
