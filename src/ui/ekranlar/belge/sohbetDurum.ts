import type { WebSonucu } from "../../../cekirdek/web";
import type { KontrolBulgusu, Secim } from "../../../alan/belge/sorgular";
import { yasliMi, type CihazMetniDeposu } from "../../../oturum/cihazMetni";
import { ortakMi } from "../../../oturum/ortakBilgisayar";
import { sohbetOku as kayitliOku, sohbetSakla, type SohbetKaydi } from "../asistan/sohbetKalici";
import { kaynakUnut } from "./kaynakDurum";
import type { Yonlendirme } from "../../../alan/asistan/sorgular";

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
  /** The answer is an edit: a piece of the open paper ("parca"), or the changed paragraphs of a whole-paper edit ("tum"). It never replaces the whole paper and, for "tum", never becomes a paper of its own (2.32). */
  duzenleme?: "parca" | "tum";
  okunan: string[];
  /** The marks [B1] … of the answer and what each stands for (20-UA-01); the read text is kept in memory only and never saved on the device. */
  kaynaklar?: { etiket: string; ad: string; takma?: string; metin?: string }[];
  /** Of those, the ones only partly sent; and the ones the size limit left out. */
  kesik?: string[];
  sigmayan?: string[];
  /** Chosen documents that could not be read and were left out on the lawyer's word. */
  okunamayan?: string[];
  /** The answer used the provider's web search (or the key's provider has none): the quiet line "Web'de arandı" with the sources. */
  web?: WebSonucu;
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
  /** A plain question the program has a safer place for: İçtihat, a calculator or the deadline calculation (2.34). */
  yonlendir?: Yonlendirme;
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

/**
 * The conversations of the dosyas' Asistan, by key: the dosya page and the document window of that dosya show the same one. Since 2.22.1 the
 * Asistan page's own conversations (no file) live here too: their key is "" (the first one) or "#<time>", and their kayıt no is "".
 */
let dosyalar: ReadonlyMap<string, readonly Mesaj[]> = new Map();
const BOS: readonly Mesaj[] = [];
const dinleyici = new Set<() => void>();

function yayin(dosyaSonraki: ReadonlyMap<string, readonly Mesaj[]> = dosyalar, kaydet = true) {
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
  return [...dosyalar].map(([anahtar, mesajlar]) => ({ anahtar, guncel: son(mesajlar), mesajlar, ...(adlar.has(anahtar) ? { ad: adlar.get(anahtar) as string } : {}), ...(burolu.has(anahtar) ? { dosyaBagli: true } : {}) })).filter((k) => k.mesajlar.length > 0);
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
    for (const k of kayitlar) {
      // what comes back from the device goes to the list: the page opens on its start screen, never inside an old conversation
      if ((d.get(k.anahtar)?.length ?? 0) > 0) continue;
      d.set(k.anahtar, k.mesajlar);
      if (k.ad) adlar.set(k.anahtar, k.ad);
      if (k.dosyaBagli) burolu.add(k.anahtar);
      if (k.anahtar === dosyaEtkinAnahtar("")) etkin.set("", `#${Date.now()}`);
    }
    yayin(d, false);
  }).catch(() => undefined);
}

// ---- more than one conversation per file (2.21.1): opening a file starts a fresh one; the earlier ones stay in the same store
// under "<kayıt no>#<time>" and are listed under "Geçmiş". Which key is the file's current conversation is kept in memory only.
const etkin = new Map<string, string>();
const taze = new Set<string>();
const calisan = new Set<string>();
/** The names people gave to conversations, by key (kept with the conversation on this device). */
const adlar = new Map<string, string>();
/** Conversations in which office material was ever sent: web search stays off in them, also after a reload. */
const burolu = new Set<string>();
export const sohbetBurolu = (anahtar: string): boolean => burolu.has(anahtar);
export function sohbetBuroluIsaretle(anahtar: string): void {
  if (burolu.has(anahtar)) return;
  burolu.add(anahtar);
  yayin(dosyalar);
}
/** The file a stored conversation belongs to ("D-0001#1700000000000" → "D-0001"). */
export const sohbetDosyaNo = (anahtar: string): string => anahtar.split("#")[0] ?? anahtar;
/** The key under which the file's current conversation is stored. */
export const dosyaEtkinAnahtar = (kayitNo: string): string => etkin.get(kayitNo) ?? kayitNo;

/**
 * Opening a file (or coming back to it): the panel starts with an empty conversation. The earlier one is NOT deleted: it keeps its
 * key and is listed by `dosyaGecmisi`. A conversation still running keeps running into its own key. An empty current one is reused.
 */
export function dosyaSohbetiniTazele(kayitNo: string): void {
  if (taze.delete(kayitNo)) return;
  const simdiki = etkin.get(kayitNo);
  // a conversation of an earlier opening that is still empty is reused; the file's own key is never the current one again, so what the device gives back later lands in the list
  if (simdiki !== undefined && (dosyalar.get(simdiki)?.length ?? 0) === 0) return kaynakUnut(simdiki);
  let yeni = `${kayitNo}#${Date.now()}`;
  while (dosyalar.has(yeni)) yeni += "x";
  etkin.set(kayitNo, yeni);
  yayin(dosyalar, false);
}

/** "Yeni konuşma": the file's (or the page's, `kayitNo` "") current conversation is left as it is, kept and listed, and an empty one starts. An empty current one is reused. */
export function dosyaYeniKonusma(kayitNo: string): void {
  taze.delete(kayitNo);
  dosyaSohbetiniTazele(kayitNo);
}

/** Reopens an earlier conversation of the file as its current one. */
export function dosyaSohbetiniSec(kayitNo: string, anahtar: string, sonrakiAcilis = false): void {
  if (sohbetDosyaNo(anahtar) !== kayitNo || !dosyalar.has(anahtar)) return;
  if (anahtar === kayitNo) etkin.delete(kayitNo);
  else etkin.set(kayitNo, anahtar);
  // from outside the file ("Son konuşmalar"): the opening that follows must not replace it
  if (sonrakiAcilis) taze.add(kayitNo);
  yayin(dosyalar, false);
}

/** A turn is on its way for this conversation (it keeps running when the lawyer leaves the file). */
export function sohbetCalisiyor(anahtar: string, calisiyor: boolean): void {
  if (calisiyor) calisan.add(anahtar);
  else calisan.delete(anahtar);
  yayin(dosyalar, false);
}

export interface GecmisSatiri {
  anahtar: string;
  ilkSoru: string;
  son: number;
  calisiyor: boolean;
}

/** The earlier conversations of a file, running ones first, then newest first. The current one is not listed. */
export function dosyaGecmisi(kayitNo: string): GecmisSatiri[] {
  const simdiki = dosyaEtkinAnahtar(kayitNo);
  const satirlar: GecmisSatiri[] = [];
  for (const [anahtar, l] of dosyalar) {
    if (anahtar === simdiki || sohbetDosyaNo(anahtar) !== kayitNo) continue;
    const ilk = l.find((m) => m.kim === "ben");
    if (ilk) satirlar.push({ anahtar, ilkSoru: ilk.metin, son: l[l.length - 1]?.at ?? 0, calisiyor: calisan.has(anahtar) });
  }
  return satirlar.sort((a, b) => Number(b.calisiyor) - Number(a.calisiyor) || b.son - a.son);
}

/**
 * Removes ONE conversation from this device (2.22.2): its memory and, a moment later, its encrypted copy. This is chat history in the
 * browser; no Drive file is touched. A conversation whose answer is still on its way is kept (its answer would only write it back).
 */
export function sohbetKaldir(anahtar: string): void {
  if (!dosyalar.has(anahtar) || calisan.has(anahtar)) return;
  const k = new Map(dosyalar);
  k.delete(anahtar);
  adlar.delete(anahtar);
  burolu.delete(anahtar);
  for (const [no, a] of etkin) if (a === anahtar) etkin.delete(no);
  yayin(k);
}

/** "Tümünü sil": every conversation of this device that is not running. Returns how many were removed. */
export function tumSohbetleriKaldir(): number {
  const kalan = new Map([...dosyalar].filter(([a]) => calisan.has(a)));
  const n = dosyalar.size - kalan.size;
  if (n === 0) return 0;
  for (const a of [...adlar.keys()]) if (!kalan.has(a)) adlar.delete(a);
  for (const a of [...burolu]) if (!kalan.has(a)) burolu.delete(a);
  for (const [no, a] of etkin) if (!kalan.has(a)) etkin.delete(no);
  yayin(kalan);
  return n;
}

/** "Yeniden adlandır": the name the list shows for a conversation; an empty name takes it back. */
export function sohbetAdlandir(anahtar: string, ad: string): void {
  if (!dosyalar.has(anahtar)) return;
  const t = ad.trim().slice(0, 80);
  if (t === "") adlar.delete(anahtar);
  else adlar.set(anahtar, t);
  yayin(dosyalar);
}

/** Removes the current conversation from the memory and, a moment later, from the device. */
export function sohbetiSil(kayitNo = ""): void {
  const anahtar = dosyaEtkinAnahtar(kayitNo);
  if (!dosyalar.has(anahtar)) return;
  const k = new Map(dosyalar);
  k.delete(anahtar);
  burolu.delete(anahtar);
  yayin(k);
}

export function dosyaSohbetiOku(kayitNo: string): readonly Mesaj[] {
  return dosyalar.get(dosyaEtkinAnahtar(kayitNo)) ?? BOS;
}

/** `anahtar`: the conversation a turn started in (it may no longer be the file's current one). */
export function dosyaMesajiEkle(kayitNo: string, m: Mesaj, anahtar: string = dosyaEtkinAnahtar(kayitNo)): void {
  yayin(new Map(dosyalar).set(anahtar, [...(dosyalar.get(anahtar) ?? BOS), m]));
}

export function dosyaSohbetiniTemizle(kayitNo: string): void {
  sohbetiSil(kayitNo);
}

/** An error is no message of the thread: the lawyer's last words come out again (they go back into the box). */
export function sonMesajiKaldir(kayitNo = "", anahtar?: string): void {
  const a = anahtar ?? dosyaEtkinAnahtar(kayitNo);
  const l = dosyalar.get(a) ?? BOS;
  if (l.length) yayin(new Map(dosyalar).set(a, l.slice(0, -1)));
}

export function sohbetDinle(fn: () => void) {
  dinleyici.add(fn);
  return () => void dinleyici.delete(fn);
}

/** The Asistan page's current conversation (no file). */
export function sohbetOku(): readonly Mesaj[] {
  return dosyaSohbetiOku("");
}

export function mesajEkle(kim: Mesaj["kim"], metin: string, at: number, ek?: MesajEk): void {
  dosyaMesajiEkle("", { kim, metin, at, ...(ek ? { ek } : {}) });
}

/** The chat as a device-text store. It lives in memory only (MIMARI §8); the session also clears it on Çıkış and after 30 days. */
export const sohbetDeposu: CihazMetniDeposu = {
  // Çıkış or another person: what was said is written under the person's key first, then the memory is emptied
  temizle() {
    const n = [...dosyalar.values()].reduce((t, l) => t + l.length, 0);
    etkin.clear();
    taze.clear();
    kaynakUnut();
    calisan.clear();
    // written first: the names and the marks go to the device with the conversations they belong to
    if (n) simdiSakla();
    adlar.clear();
    burolu.clear();
    saklamaPlaniniBirak();
    if (n) yayin(new Map(), false);
    return n;
  },
  yasliTemizle(simdi, gun) {
    const dosyaKalan = new Map<string, readonly Mesaj[]>();
    let n = 0;
    for (const [no, l] of dosyalar) {
      const k = l.filter((m) => !yasliMi(m.at, simdi, gun));
      n += l.length - k.length;
      if (k.length) dosyaKalan.set(no, k);
    }
    if (n > 0) yayin(dosyaKalan);
    return n;
  },
};

/** One stored conversation in short: for "Son konuşmalar" of the Asistan page. `kayitNo` is "" for the page's own chat. Read only. */
export interface SohbetOzeti {
  /** The key of the conversation in the store. */
  anahtar: string;
  kayitNo: string;
  ilkSoru: string;
  son: number;
  mesajSayisi: number;
  /** A turn of this conversation is still on its way. */
  calisiyor: boolean;
  /** An answer of this conversation searched the web. */
  webde: boolean;
  /** The name the person gave it ("Yeniden adlandır"); without one the list shows the first question. */
  ad?: string;
}

/** The conversations in memory: one still running first, then newest first (the page's own and each file's). A conversation without a question of the lawyer is left out. */
export function sohbetOzetleri(): SohbetOzeti[] {
  const ozet = (anahtar: string, l: readonly Mesaj[]): SohbetOzeti | null => {
    const ilk = l.find((m) => m.kim === "ben");
    return ilk ? { anahtar, kayitNo: sohbetDosyaNo(anahtar), ilkSoru: ilk.metin, son: l[l.length - 1]?.at ?? 0, mesajSayisi: l.length, calisiyor: calisan.has(anahtar), webde: l.some((m) => m.ek?.web?.arandi === true), ...(adlar.has(anahtar) ? { ad: adlar.get(anahtar) as string } : {}) } : null;
  };
  return [...dosyalar].map(([k, l]) => ozet(k, l)).filter((x): x is SohbetOzeti => x !== null).sort((a, b) => Number(b.calisiyor) - Number(a.calisiyor) || b.son - a.son);
}
