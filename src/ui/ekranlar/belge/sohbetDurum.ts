import type { KontrolBulgusu, Secim } from "../../../alan/belge/sorgular";
import { yasliMi, type CihazMetniDeposu } from "../../../oturum/cihazMetni";

/** What sits under an answer: the documents that were read (names, none = nothing is shown) and whether it may become a draft. */
export interface OneriHedefi {
  belge: string;
  surum: number;
  secim: Secim;
}

const belgeSurumleri = new WeakMap<object, number>();
let sonrakiSurum = 0;
export function icerikSurumu(paragraflar: object): number {
  const varOlan = belgeSurumleri.get(paragraflar);
  if (varOlan !== undefined) return varOlan;
  const yeni = ++sonrakiSurum;
  belgeSurumleri.set(paragraflar, yeni);
  return yeni;
}

export interface MesajEk {
  hedef?: OneriHedefi;
  karsilastirma?: { ad: string; once: string; surum?: number };
  okunan: string[];
  /** Of those, the ones only partly sent; and the ones the size limit left out. */
  kesik?: string[];
  sigmayan?: string[];
  acilabilir: boolean;
  /** The answer is a paper: it is drawn as a document card (title, first lines, the lawyer's checks folded). */
  kart?: boolean;
  /** Under the answer: the office role that answered ("Hızlı", "Ayrıntılı") and the seconds it took. */
  rol?: string;
  sn?: number;
  baslik: string;
  /** The program's own check of the answer (`belgeKontrolu`, run with the lawyer's question as a source): the paper without the lawyer's checks, those checks, and the findings. */
  kontrol?: { temizMetin: string; kontrolNotlari: string[]; bulgular: KontrolBulgusu[] };
  /** The office template the answer was written from, so "Belge olarak aç" keeps its pattern. */
  sablon?: { id: string; ad: string };
}

export interface Mesaj {
  belge?: string;
  kim: "ben" | "model";
  metin: string;
  /** When it was said, on this computer's clock (epoch ms). */
  at: number;
  /** An answer of the model carries its scope line and what it may become. */
  ek?: MesajEk;
}

let liste: readonly Mesaj[] = [];
/** The conversations of the dosyas' Agent, by kayıt no: the dosya page and the document window of that dosya show the same one. */
let dosyalar: ReadonlyMap<string, readonly Mesaj[]> = new Map();
const BOS: readonly Mesaj[] = [];
const dinleyici = new Set<() => void>();

function yayin(sonraki: readonly Mesaj[], dosyaSonraki: ReadonlyMap<string, readonly Mesaj[]> = dosyalar) {
  liste = sonraki;
  dosyalar = dosyaSonraki;
  for (const fn of dinleyici) fn();
}

export function dosyaSohbetiOku(kayitNo: string): readonly Mesaj[] {
  return dosyalar.get(kayitNo) ?? BOS;
}

export function dosyaMesajiEkle(kayitNo: string, m: Mesaj): void {
  yayin(liste, new Map(dosyalar).set(kayitNo, [...dosyaSohbetiOku(kayitNo), m]));
}

export function dosyaSohbetiniTemizle(kayitNo: string): void {
  if (!dosyalar.has(kayitNo)) return;
  const k = new Map(dosyalar);
  k.delete(kayitNo);
  yayin(liste, k);
}

/** An error is no message of the thread: the lawyer's last words come out again (they go back into the box). */
export function sonMesajiKaldir(kayitNo?: string): void {
  if (kayitNo === undefined) { if (liste.length) yayin(liste.slice(0, -1)); return; }
  const l = dosyaSohbetiOku(kayitNo);
  if (l.length) yayin(liste, new Map(dosyalar).set(kayitNo, l.slice(0, -1)));
}

export function sohbetDinle(fn: () => void) {
  dinleyici.add(fn);
  return () => void dinleyici.delete(fn);
}

export function sohbetOku(): readonly Mesaj[] {
  return liste;
}

export function mesajEkle(kim: Mesaj["kim"], metin: string, at: number, ek?: MesajEk): void {
  yayin([...liste, { kim, metin, at, ...(ek ? { ek } : {}) }]);
}

/** The chat as a device-text store. It lives in memory only (MIMARI §8); the session also clears it on Çıkış and after 30 days. */
export const sohbetDeposu: CihazMetniDeposu = {
  temizle() {
    const n = liste.length + [...dosyalar.values()].reduce((t, l) => t + l.length, 0);
    if (n) yayin([], new Map());
    return n;
  },
  yasliTemizle(simdi, gun) {
    const kalan = liste.filter((m) => !yasliMi(m.at, simdi, gun));
    const dosyaKalan = new Map<string, readonly Mesaj[]>();
    let n = liste.length - kalan.length;
    for (const [no, l] of dosyalar) {
      const k = l.filter((m) => !yasliMi(m.at, simdi, gun));
      n += l.length - k.length;
      if (k.length) dosyaKalan.set(no, k);
    }
    if (n > 0) yayin(kalan, dosyaKalan);
    return n;
  },
};
