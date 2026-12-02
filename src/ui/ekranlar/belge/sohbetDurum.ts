import type { KontrolBulgusu, Secim } from "../../../alan/belge/sorgular";
import { yasliMi, type CihazMetniDeposu } from "../../../oturum/cihazMetni";
import { ortakMi } from "../../../oturum/ortakBilgisayar";
import { sohbetOku as kayitliOku, sohbetSakla, type SohbetKaydi } from "../asistan/sohbetKalici";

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
  /** The marks [B1] … of the answer and what each stands for (20-UA-01); the read text is kept in memory only and never saved on the device. */
  kaynaklar?: { etiket: string; ad: string; takma?: string; metin?: string }[];
  /** Of those, the ones only partly sent; and the ones the size limit left out. */
  kesik?: string[];
  sigmayan?: string[];
  acilabilir: boolean;
  /** The answer is a paper: it is drawn as a document card (title, first lines, the lawyer's checks folded). */
  kart?: boolean;
  /** The answer of "Tarih ve süreleri çıkar": each date gets "Süre olarak ekle". */
  takvim?: boolean;
  /** The answer of "Taslağı gözden geçir": each observation that names a paragraph gets "Git". */
  gozden?: boolean;
  /** Under the answer: the office role that answered ("Hızlı", "Ayrıntılı") and the seconds it took. */
  rol?: string;
  /** A later model of the role answered (the relay said so): the line adds "yedek model". */
  yedek?: boolean;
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
/** The conversations of the dosyas' Asistan, by kayıt no: the dosya page and the document window of that dosya show the same one. */
let dosyalar: ReadonlyMap<string, readonly Mesaj[]> = new Map();
const BOS: readonly Mesaj[] = [];
const dinleyici = new Set<() => void>();

function yayin(sonraki: readonly Mesaj[], dosyaSonraki: ReadonlyMap<string, readonly Mesaj[]> = dosyalar, kaydet = true) {
  liste = sonraki;
  dosyalar = dosyaSonraki;
  for (const fn of dinleyici) fn();
  if (kaydet) saklamaPlanla();
}

// ---- kept on this device for the person (18-A-08): written a moment after a change, encrypted, never on a shared computer
export const SOHBET_SAKLAMA_MS = 1000;
let kisi = "";
let saklama: Storage | null = null;
let saat: ReturnType<typeof setTimeout> | null = null;
let nesil = 0;
let yukleme: Promise<void> = Promise.resolve();
let yazma: Promise<void> = Promise.resolve();
export const sohbetYuklemeBekle = (): Promise<void> => yukleme;
export const sohbetYazmaBekle = (): Promise<void> => yazma;

function cihazDeposu(): Storage | null {
  if (saklama) return saklama;
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function paket(): SohbetKaydi[] {
  const son = (l: readonly Mesaj[]) => l[l.length - 1]?.at ?? 0;
  return [{ anahtar: "", guncel: son(liste), mesajlar: liste }, ...[...dosyalar].map(([anahtar, mesajlar]) => ({ anahtar, guncel: son(mesajlar), mesajlar }))].filter((k) => k.mesajlar.length > 0);
}

function simdiSakla(): void {
  if (saat !== null) clearTimeout(saat);
  saat = null;
  const depo = cihazDeposu();
  if (!kisi || !depo || ortakMi(depo)) return;
  const [sahip, kayitlar] = [kisi, paket()];
  yazma = yazma.then(() => sohbetSakla(depo, sahip, kayitlar).then(() => undefined)).catch(() => undefined);
}

function saklamaPlanla(): void {
  if (!kisi || saat !== null) return;
  const bu = nesil;
  saat = setTimeout(() => { saat = null; if (bu === nesil) void yukleme.then(() => (bu === nesil ? simdiSakla() : undefined)); }, SOHBET_SAKLAMA_MS);
}

function saklamaPlaniniBirak(): void {
  nesil += 1;
  if (saat !== null) clearTimeout(saat);
  saat = null;
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => { if (saat !== null) simdiSakla(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && saat !== null) simdiSakla(); });
}

/** The person at the keyboard: their conversations come back from this device (nothing on a shared computer). The same person again: nothing. */
export function sohbetKisiKoy(eposta: string, simdi: Date = new Date(), depo?: Storage): void {
  if (depo) saklama = depo;
  const yeni = eposta.trim().toLowerCase();
  if (yeni === kisi) return;
  saklamaPlaniniBirak();
  kisi = yeni;
  if (!yeni) return;
  const secili = cihazDeposu();
  if (!secili || ortakMi(secili)) return;
  yukleme = yukleme.then(async () => {
    const kayitlar = await kayitliOku(secili, yeni, simdi);
    if (kayitlar.length === 0 || kisi !== yeni) return;
    const d = new Map(dosyalar);
    let genel = liste;
    for (const k of kayitlar) {
      if (k.anahtar === "") { if (genel.length === 0) genel = k.mesajlar; }
      else if (!d.has(k.anahtar)) d.set(k.anahtar, k.mesajlar);
    }
    yayin(genel, d, false);
  }).catch(() => undefined);
}

/** "Yeni sohbet": this conversation goes from the memory and, a moment later, from the device. */
export function sohbetiSil(kayitNo?: string): void {
  if (kayitNo === undefined) { if (liste.length) yayin([]); return; }
  if (!dosyalar.has(kayitNo)) return;
  const k = new Map(dosyalar);
  k.delete(kayitNo);
  yayin(liste, k);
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
  // Çıkış or another person: what was said is written under the person's key first, then the memory is emptied
  temizle() {
    const n = liste.length + [...dosyalar.values()].reduce((t, l) => t + l.length, 0);
    if (n) simdiSakla();
    saklamaPlaniniBirak();
    if (n) yayin([], new Map(), false);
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

/** One stored conversation in short: for "Son konuşmalar" of the Asistan page. `kayitNo` is "" for the page's own chat. Read only. */
export interface SohbetOzeti {
  kayitNo: string;
  ilkSoru: string;
  son: number;
  mesajSayisi: number;
}

/** The conversations in memory, newest first (the page's own chat and each file's). A conversation without a question of the lawyer is left out. */
export function sohbetOzetleri(): SohbetOzeti[] {
  const ozet = (kayitNo: string, l: readonly Mesaj[]): SohbetOzeti | null => {
    const ilk = l.find((m) => m.kim === "ben");
    return ilk ? { kayitNo, ilkSoru: ilk.metin, son: l[l.length - 1]?.at ?? 0, mesajSayisi: l.length } : null;
  };
  return [ozet("", liste), ...[...dosyalar].map(([k, l]) => ozet(k, l))].filter((x): x is SohbetOzeti => x !== null).sort((a, b) => b.son - a.son);
}
