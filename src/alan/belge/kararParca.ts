import { katla } from "./emsalSorgu";

/**
 * Picks, from the FULL text of a decision, the passages the model gets: the windows that hold the most of the search words
 * and the legal cue words of a reasoning ("gerekçe", "hüküm", "TBK 344" …), never simply the first lines. Pure.
 */

export const PASAJ_AZAMI = 1600;
export const PASAJ_TOPLAM_AZAMI = 5000;
/** Placed between two passages of one decision. */
export const PASAJ_ARASI = " […] ";

export interface Pencere {
  /** Offsets in the text with its white space made single (the text `metin` of the result is cut from). */
  bas: number;
  son: number;
}

export interface PasajSonucu {
  metin: string;
  pencereler: Pencere[];
  /** "dusuk": none of the search words was found, the passage is only the best guess. */
  guven: "yuksek" | "dusuk";
  /** How many distinct search words the chosen passages hold. */
  eslesen: number;
}

/** Words that say nothing about a case. */
const DOLGU = new Set("olarak ancak ayrica nitekim oysa bunun bunlar icin gibi kadar daha cok ile ve veya ama fakat ise bile sonra once hakkinda uzerine davaci davali mahkeme".split(" "));

/** Cue words of a reasoning, on the folded text. */
const IPUCLARI: readonly RegExp[] = [
  /gerekce/,
  /hukum/,
  /sonuc olarak|sonucu itibariyla/,
  /\bkabul/,
  /\boysa\b/,
  /bu nedenle|bu sebeple|bu itibarla/,
  /emsal/,
  /tbk\s*(m\.?\s*)?344|\b344\b/,
  /hakkaniyet/,
  /rayic/,
  /bilirkisi/,
  /ispat/,
  /yerinde\s+(degil|gorul)|isabetli/,
];

const kelimeler = (t: string): string[] => katla(t).match(/[a-z0-9]{3,}/g) ?? [];

/** The search stems with their weights: the search phrase counts twice as much as the claim. */
function govdeler(sorgu: string, secim: string): Map<string, number> {
  const m = new Map<string, number>();
  const ekle = (k: string, a: number) => {
    if (DOLGU.has(k)) return;
    const sayi = /^\d+$/.test(k);
    if (!sayi && k.length < 4) return;
    const g = sayi ? k : k.slice(0, 5);
    if (!m.has(g) || (m.get(g) ?? 0) < a) m.set(g, a);
  };
  for (const k of kelimeler(sorgu)) ekle(k, 2);
  for (const k of kelimeler(secim)) ekle(k, 1);
  return m;
}

interface Aday {
  bas: number;
  son: number;
  puan: number;
  govde: Set<string>;
}

function degerlendir(f: string, bas: number, son: number, gov: Map<string, number>, desenler: Map<string, RegExp>): Aday {
  const parca = f.slice(bas, son);
  const govde = new Set<string>();
  let puan = 0;
  for (const [g, a] of gov) {
    if (desenler.get(g)?.test(parca)) {
      govde.add(g);
      puan += 3 * a;
    }
  }
  for (const r of IPUCLARI) if (r.test(parca)) puan += 1;
  return { bas, son, puan, govde };
}

/**
 * The best passages of `tam` for a search (`sorgu`) and the claim (`secim`): at most two windows of about half of `azami`,
 * in text order, joined with " […] ". A text no longer than `azami` is returned whole.
 */
export function ilgiliParca(tam: string, sorgu: string, secim = "", azami = PASAJ_AZAMI): PasajSonucu {
  const metin = tam.replace(/\s+/g, " ").trim();
  const gov = govdeler(sorgu, secim);
  const desenler = new Map<string, RegExp>();
  for (const g of gov.keys()) desenler.set(g, new RegExp(`(?<![a-z0-9])${g}`));
  const f = katla(metin);
  if (f.length !== metin.length) return { metin: metin.slice(0, azami), pencereler: [{ bas: 0, son: Math.min(metin.length, azami) }], guven: "dusuk", eslesen: 0 };
  if (metin.length <= azami) {
    const a = degerlendir(f, 0, metin.length, gov, desenler);
    return { metin, pencereler: [{ bas: 0, son: metin.length }], guven: a.govde.size > 0 ? "yuksek" : "dusuk", eslesen: a.govde.size };
  }
  const boy = Math.max(200, Math.floor((azami - PASAJ_ARASI.length) / 2));
  const adim = Math.max(1, Math.floor(boy / 2));
  const adaylar: Aday[] = [];
  for (let b = 0; b < metin.length; b += adim) {
    let bas = b;
    if (bas > 0) {
      const bosluk = metin.indexOf(" ", bas);
      if (bosluk >= 0 && bosluk - bas < 40) bas = bosluk + 1;
    }
    let son = Math.min(metin.length, bas + boy);
    if (son < metin.length) {
      const bosluk = metin.lastIndexOf(" ", son);
      if (bosluk > bas + boy - 80) son = bosluk;
    }
    if (son > bas) adaylar.push(degerlendir(f, bas, son, gov, desenler));
    if (son >= metin.length) break;
  }
  // an equal score goes to the window nearest the place where reasoning usually sits (two thirds into the text)
  const ideal = metin.length * 0.65;
  const yakin = (a: Aday): number => Math.abs((a.bas + a.son) / 2 - ideal);
  const sirali = [...adaylar].sort((x, y) => y.puan - x.puan || yakin(x) - yakin(y));
  const birinci = sirali[0];
  if (!birinci) return { metin: metin.slice(0, azami), pencereler: [{ bas: 0, son: Math.min(metin.length, azami) }], guven: "dusuk", eslesen: 0 };
  const secilen = [birinci];
  const ikinci = sirali.find((a) => a !== birinci && (a.son <= birinci.bas || a.bas >= birinci.son));
  if (ikinci && ikinci.puan > 0 && birinci.govde.size > 0) secilen.push(ikinci);
  secilen.sort((x, y) => x.bas - y.bas);
  const govde = new Set(secilen.flatMap((a) => [...a.govde]));
  return {
    metin: secilen.map((a) => metin.slice(a.bas, a.son)).join(PASAJ_ARASI),
    pencereler: secilen.map((a) => ({ bas: a.bas, son: a.son })),
    guven: govde.size > 0 ? "yuksek" : "dusuk",
    eslesen: govde.size,
  };
}

/** The per-decision cap when `n` decisions share the total: 1,600 each, never more than 5,000 together. */
export const pasajSiniri = (n: number): number => Math.max(300, Math.min(PASAJ_AZAMI, Math.floor(PASAJ_TOPLAM_AZAMI / Math.max(1, n))));
