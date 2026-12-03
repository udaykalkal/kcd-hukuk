import { kurusOku, liraMetni } from "../cekirdek/para";
import { ucretDonemi } from "../alan/hukuk/ucretDonemi";
import { bilirkisiDonemi } from "../alan/hukuk/bilirkisiTarife";
import { kidemDonemi } from "../alan/hukuk/kidemTavani";
import { TARIFE_IKI_BICIMLI, tarifeSatiriCoz } from "../alan/hukuk/tarifeSatiri";
import type { Getir } from "../google/oauth";

/** The page's way of asking the relay (the same shape the other services take). */
export type OranGetir = Getir;
import type { TabloGorunumu } from "./resmiGirdi";

/** What the relay keeps of the official rate service: never the key, only its last four characters. */
export interface OranOnerisi {
  alan?: string;
  tablo: string;
  /** The day it is in force from (YYYY-MM-DD); for an index, the first day of its month. */
  a: string;
  b: number;
  bitis?: string;
  alinti?: string;
  /** "TCMB EVDS · <seri>" */
  kaynak: string;
}
export type IncelemeEylemi = "incele" | "kural" | "coz";
export interface YayinFarki { acikIs?:{not:string;kim:string;tarih:string;surum:string}; ad?:string; gruplar?:string[]; tablo:string; adres:string; kabul?:string; pasaj?:string; surum?:string; hata:boolean }
export interface OranDurumu {
  eksikKaynaklar?:string[];
  yayinlar?:YayinFarki[];
  acik: boolean;
  asgariHata?: string | null;
  /** False: read from the public pages, which carry fewer tables. */
  anahtarli?: boolean;
  /** The tables this check can read. */
  okunan?: string[];
  son4: string;
  sonKontrol: string | null;
  hata: string | null;
  oneriler: OranOnerisi[];
}

/** The tables the service feeds. */
const BESLENEN = ["yasal-faiz", "ticari-avans", "tufe", "yi-ufe", "tufe-yillik", "ufe-yillik", "tufe-ortalama"];

const KOK = "/aktarici/oran";

async function iste(getir: Getir, yol: string, yontem: "GET" | "POST", govde?: unknown): Promise<OranDurumu | null> { // katman: baslik-degil
  try {
    const y = await getir(`${KOK}/${yol}`, { method: yontem, headers: govde === undefined ? {} : { "content-type": "application/json" }, ...(govde === undefined ? {} : { body: JSON.stringify(govde) }) });
    if (y.status !== 200) return null;
    const g = (await y.json()) as Partial<OranDurumu>;
    return { acik: g.acik === true, eksikKaynaklar:Array.isArray(g.eksikKaynaklar)?g.eksikKaynaklar:[], asgariHata: g.asgariHata ?? null, yayinlar:Array.isArray(g.yayinlar)?g.yayinlar:[], ...(typeof g.anahtarli === "boolean" ? { anahtarli: g.anahtarli } : {}), ...(Array.isArray(g.okunan) ? { okunan: g.okunan } : {}), son4: g.son4 ?? "", sonKontrol: g.sonKontrol ?? null, hata: g.hata ?? null, oneriler: Array.isArray(g.oneriler) ? g.oneriler : [] };
  } catch {
    return null;
  }
}

/** Null when the relay does not answer (not a yönetici, not at the host): the screen then shows nothing. */
export const oranDurumuOku = (getir: Getir) => iste(getir, "durum", "GET");
/**
 * The read-only summary every member may see (contract C-3.6): which tables wait for approval, how many, and when the
 * service last looked. No key, no control. Null when the relay does not answer or sends no usable summary.
 */
export async function oranOzetiOku(getir: Getir): Promise<{ tablolar: { ad: string; bekleyen: number }[]; sonKontrol: string } | null> {
  try {
    const y = await getir(`${KOK}/durum`, { method: "GET", headers: {} }); // katman: baslik-degil
    if (y.status !== 200) return null;
    const g = (await y.json()) as { ozet?: { tablolar?: unknown; sonKontrol?: unknown } | null } | null;
    const o = g?.ozet;
    if (!o || !Array.isArray(o.tablolar)) return null;
    const tablolar = (o.tablolar as unknown[]).flatMap((t) => {
      const x = t as { ad?: unknown; bekleyen?: unknown } | null;
      return x && typeof x.ad === "string" && typeof x.bekleyen === "number" && Number.isFinite(x.bekleyen) ? [{ ad: x.ad, bekleyen: x.bekleyen }] : [];
    });
    return { tablolar, sonKontrol: typeof o.sonKontrol === "string" ? o.sonKontrol : "" };
  } catch {
    return null;
  }
}
export const oranAnahtariKoy = (getir: Getir, anahtar: string) => iste(getir, "anahtar", "POST", { anahtar }); // katman: baslik-degil
/** Asks the relay to fetch now; `mevcut` lets it leave out what the tables already hold. */
export const oranKontrolEt = (getir: Getir, mevcut: Record<string, { a: string; b: number }[]>) => iste(getir, "kontrol", "POST", { mevcut }); // katman: baslik-degil

export async function yayinIncelendi(getir:Getir,tablo:string,surum:string,eylem:IncelemeEylemi = "incele",not = "") {
  const durum = await iste(getir,"yayin-incele","POST",{tablo,surum,eylem,not}); // katman: baslik-degil
  if (durum && eylem !== "incele") window.dispatchEvent(new Event("kcd-kural-incelemesi"));
  return durum;
}


/**
 * The number inside a figure as the table's view spells it: "%39,75", "64.948,77", "3150,10", "15". The comma is the decimal point
 * and, when there is one, the dots are thousands; a plain "39.75" is read as typed. NaN when there is no number.
 */
export function degerSayisi(metin: string): number {
  const t = metin.replace(/[%₺\s]|TL|endeks/gi, "");
  if (t === "") return Number.NaN;
  return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
}
/** Two spellings of one figure (the table's view and the text a proposal would write). */
export const ayniDeger = (a: string, b: string): boolean => {
  const x = degerSayisi(a), y = degerSayisi(b);
  return Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) < 1e-9;
};
const sayi = degerSayisi;
const gg = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/** The rows the office holds for the tables the service feeds, as the relay wants them. */
export function mevcutSatirlar(gorunum: readonly TabloGorunumu[]): Record<string, { a: string; b: number }[]> {
  const cikti: Record<string, { a: string; b: number }[]> = {};
  for (const t of gorunum) if (BESLENEN.includes(t.tanim.ad)) cikti[t.tanim.ad] = t.satirlar.map((s) => ({ a: s.a, b: sayi(s.b) }));
  return cikti;
}

/** What the person sees for one proposal, and what approving it sends to the table command. */
export interface OneriSatiri {
  anahtar: string;
  baslik: string;
  alt: string;
  fark: string;
  komut: "resmiTabloSatirEkle" | "resmiTabloSatirDuzelt";
  girdi: { tablo: string; a: string; b: string; kaynak: string; eskiA?: string; beklenenB?: string };
  /** The row's own key in the table (a rate: the ISO day; a dated or yearly row: its name): what a hand-written row is matched by. */
  satirAnahtari: string;
}

const yazi = (b: number, endeks: boolean): string => (endeks ? b.toFixed(2) : String(Number(b.toFixed(3)))).replace(".", ",");

/**
 * The proposals worth showing: a day newer than the table's latest row, or another value for a day it has; not those the
 * person set aside (`yoksayilan`, the keys of `oneriAnahtari`).
 */
export function oneriSatirlari(oneriler: readonly OranOnerisi[], gorunum: readonly TabloGorunumu[], yoksayilan: ReadonlySet<string>): OneriSatiri[] {
  const satirlar: OneriSatiri[] = [];
  for (const o of oneriler) {
    const t = gorunum.find((x) => x.tanim.ad === o.tablo);
    if (!t || t.bozuk || !Number.isFinite(o.b) || yoksayilan.has(oneriAnahtari(o))) continue;
    if (o.alan && ["gelir-vergisi", "gelir-vergisi-ucret-disi"].includes(o.tablo)) {
      const field = t.tanim.degerler?.find(v => v.ad === o.alan);
      if (!field || !/^\d{4}-01-01$/.test(o.a)) continue;
      const year = o.a.slice(0,4), key = year + " · " + field.ad;
      const existing = t.satirlar.find(row => row.a === key);
      const money = field.tur === "tl";
      const amount = kurusOku(o.b);
      if (!amount.ok || o.b <= 0) continue;
      const value = money ? liraMetni(amount.deger) : yazi(o.b,false);
      if (existing && ayniDeger(existing.b, value)) continue;
      satirlar.push({anahtar:oneriAnahtari(o), satirAnahtari:key, baslik:t.tanim.baslik+" · "+key,
        alt:"GİB · GVK m.103 · "+year, fark:(existing?.b ?? "Kayıt yok")+" → "+value+(money ? " TL" : " %"),
        komut:existing ? "resmiTabloSatirDuzelt" : "resmiTabloSatirEkle",
        girdi:{tablo:o.tablo,a:key,b:value,kaynak:o.kaynak,...(existing ? {eskiA:key,beklenenB:existing.b} : {})}});
      continue;
    }
    if (o.tablo === "asgari-ucret") {
      const ad = o.a + " – " + (o.bitis ?? "");
      const para = kurusOku(o.b);
      if (!ucretDonemi(ad) || !para.ok || para.deger <= 0 || !o.alinti) continue;
      const deger = liraMetni(para.deger);
      const ayni = t.satirlar.find(r => ucretDonemi(r.a)?.bas === o.a);
      if (ayni?.a === ad && ayniDeger(ayni.b, deger)) continue;
      const onceki = ayni ?? [...t.satirlar].filter(r => (ucretDonemi(r.a)?.son ?? "9999") < o.a).sort((a,b) => b.a.localeCompare(a.a))[0] ?? t.satirlar.find(r => r.a === "Brüt asgari ücret");
      satirlar.push({ anahtar: oneriAnahtari(o), satirAnahtari: ad, baslik: t.tanim.baslik + " · " + deger + " TL",
        fark: (onceki ? onceki.b + " TL (" + onceki.a + ")" : "Kayıt yok") + " → " + deger + " TL",
        alt: gg(o.a) + " – " + gg(o.bitis!) + " · Aylık brüt · " + o.alinti + " · " + o.kaynak,
        komut: ayni ? "resmiTabloSatirDuzelt" : "resmiTabloSatirEkle",
        girdi: { tablo: o.tablo, a: ad, b: deger, kaynak: o.kaynak + " · " + o.alinti, ...(ayni ? { eskiA: ayni.a, beklenenB: ayni.b } : {}) }
      });
      continue;
    }
    const son = t.satirlar.reduce((m, s) => (s.a > m ? s.a : m), "");
    const ayni = t.satirlar.find((s) => s.a === o.a);
    const endeks = t.tanim.birim === "endeks";
    const deger = yazi(o.b, endeks); // what approving would write: the figure is compared in that form, rounded as it is stored
    if (ayni ? ayniDeger(ayni.b, deger) : o.a <= son && !["ticari-avans", "yasal-faiz"].includes(o.tablo)) continue;
    const kaynak = (o.kaynak.endsWith(" · hesaplandı") || o.kaynak.includes("3095 m.")) ? o.kaynak : (o.kaynak.split(" · ")[0] ?? o.kaynak);
    satirlar.push({
      anahtar: oneriAnahtari(o),
      satirAnahtari: o.a,
      baslik: `${t.tanim.baslik} · ${endeks ? deger : `%${deger}`}`,
      fark: (ayni?.b ?? [...t.satirlar].filter(r => r.a <= o.a).sort((a,b) => b.a.localeCompare(a.a))[0]?.b ?? "Kayıt yok") + " → " + deger + (endeks ? " endeks" : " %"),
      alt: `${endeks ? "Dönem" : "Yürürlük"} ${endeks ? gg(o.a).slice(3) : gg(o.a)} · Kaynak ${kaynak}`,
      komut: ayni && o.a <= son ? "resmiTabloSatirDuzelt" : "resmiTabloSatirEkle",
      girdi: { tablo: o.tablo, a: gg(o.a), b: deger, kaynak: o.kaynak, ...(ayni && o.a <= son ? { eskiA: o.a, beklenenB: ayni.b } : {}) },
    });
  }
  return satirlar;
}

/**
 * Do two row keys of one table name the same period? The same key, or two dated rows of one kind whose periods overlap (a person
 * writes "2026-01-01 – 2026-12-31" where the source said another label for the same year). Anything else is a different row.
 */
export function satirAyniDonemMi(tablo: string, x: string, y: string): boolean {
  if (x === y) return true;
  const c = tarifeSatiriCoz(tablo, x), d = tarifeSatiriCoz(tablo, y);
  if (c && d) {
    // a table with two row forms (yearly and dated): a dated row inside a year is a different period from the year's row
    if (TARIFE_IKI_BICIMLI.includes(tablo) && /^\d{4} · /.test(x) !== /^\d{4} · /.test(y)) return c.ad === d.ad && c.bas === d.bas && c.bit === d.bit;
    return c.ad === d.ad && c.bas <= d.bit && d.bas <= c.bit;
  }
  if (tablo === "bilirkisi") {
    const e = bilirkisiDonemi(x), f = bilirkisiDonemi(y);
    return !!e && !!f && e.tur === f.tur && e.bas <= f.son && f.bas <= e.son;
  }
  const kd = tablo === "kidem-tavani" ? kidemDonemi : ucretDonemi;
  if (tablo === "kidem-tavani" || tablo === "asgari-ucret") {
    const e = kd(x), f = kd(y);
    return !!e && !!f && e.bas <= f.son && f.bas <= e.son;
  }
  return false;
}

/** One proposal's identity: a newer day or another value is a different proposal, so a set-aside one comes back then. */
export const oneriAnahtari = (o: OranOnerisi): string => `${o.tablo}|${o.a}|${o.b}` + (o.alan ? "|"+o.alan+"|"+o.kaynak : "") + (o.bitis ? "|" + o.bitis + "|" + o.kaynak + "|" + o.alinti : "");

const DEGISTI = "Öneri değişti veya kaynağı doğrulanamadı. Güncel kaydı inceleyin.";

/** The check of one proposal against a relay snapshot already read: "" when it still stands. */
function oneriDurumdanDogrula(durum: NonNullable<Awaited<ReturnType<typeof iste>>>, satir: OneriSatiri): string {
  const varMi = durum.oneriler.some(o => oneriAnahtari(o) === satir.anahtar && o.kaynak === satir.girdi.kaynak) ||
    (satir.girdi.tablo === "asgari-ucret" && durum.oneriler.some(o => oneriAnahtari(o) === satir.anahtar));
  const hata = satir.girdi.tablo === "asgari-ucret" ? durum.asgariHata :
    satir.girdi.kaynak.startsWith("GİB · ") ? durum.yayinlar?.find(y => y.tablo === "gib-tarife-" + satir.girdi.a.slice(0,4))?.hata !== false : durum.hata;
  return varMi && !hata && !durum.eksikKaynaklar?.includes(satir.girdi.tablo) ? "" : DEGISTI;
}

/** Compare against the latest relay snapshot before applying the figure a lawyer saw. */
export async function oneriDogrula(getir: Getir, satir: OneriSatiri) {
  const durum = await iste(getir, "durum?kesin=1", "GET");
  if (!durum) return { durum, uyari: "Hesaplar sayfasında güncellemeleri yeniden kontrol edin." };
  return { durum, uyari: oneriDurumdanDogrula(durum, satir) };
}

/**
 * Many proposals against ONE read of the relay's current snapshot (20-K-13, rule 5a): the ones that still stand, and the ones
 * that wait with the reason. The bulk command `resmiOneriTopluOnayla` then runs only with the first group.
 */
export async function oneriTopluDogrula(getir: Getir, satirlar: readonly OneriSatiri[]): Promise<{ durum: Awaited<ReturnType<typeof iste>>; gecerli: OneriSatiri[]; bekleyen: { satir: OneriSatiri; neden: string }[] }> {
  const durum = await iste(getir, "durum?kesin=1", "GET");
  if (!durum) return { durum, gecerli: [], bekleyen: satirlar.map((satir) => ({ satir, neden: "Hesaplar sayfasında güncellemeleri yeniden kontrol edin." })) };
  const gecerli: OneriSatiri[] = [];
  const bekleyen: { satir: OneriSatiri; neden: string }[] = [];
  for (const satir of satirlar) {
    const neden = oneriDurumdanDogrula(durum, satir);
    if (neden) bekleyen.push({ satir, neden });
    else gecerli.push(satir);
  }
  return { durum, gecerli, bekleyen };
}

const YOKSAY = "kcd.oran.yoksay";
export function yoksayilanlariOku(): Set<string> {
  try {
    const g = JSON.parse(window.localStorage.getItem(YOKSAY) ?? "[]") as unknown;
    return new Set(Array.isArray(g) ? g.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}
export function yoksayilanEkle(anahtar: string): Set<string> {
  const s = yoksayilanlariOku().add(anahtar);
  try {
    window.localStorage.setItem(YOKSAY, JSON.stringify([...s].slice(-200)));
  } catch {
    /* the line comes back after a reload; nothing is lost */
  }
  return s;
}

/** One row the relay read out of a source's text, with the words it was read from (contract C-4.6). */
export interface MetindenAday {
  tablo: string;
  satir: { a: string; b: number };
  kaynakMetni: string;
  kaynakAdresi: string;
}

/**
 * Asks the relay what rows the text of one source holds (moved here from `MetindenAdaylar.tsx`, 19-K-05). `null`: no usable
 * answer (not a yönetici, no relay, a broken answer); `[]`: the source has no reader or the reader is not sure. Nothing is written.
 */
export async function metindenAdaylar(getir: Getir, tablo: string): Promise<MetindenAday[] | null> {
  try {
    const y = await getir("/aktarici/oran/metinden-adaylar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tablo }) }); // katman: baslik-degil
    if (y.status !== 200) return null;
    const g = (await y.json()) as unknown;
    if (!Array.isArray(g)) return null;
    return g.flatMap((x): MetindenAday[] => {
      const r = x as Partial<MetindenAday> | null;
      const a = r?.satir?.a;
      const b = r?.satir?.b;
      return r && typeof r.tablo === "string" && typeof a === "string" && typeof b === "number" && Number.isFinite(b) && typeof r.kaynakMetni === "string"
        ? [{ tablo: r.tablo, satir: { a, b }, kaynakMetni: r.kaynakMetni, kaynakAdresi: typeof r.kaynakAdresi === "string" ? r.kaynakAdresi : "" }]
        : [];
    });
  } catch {
    return null;
  }
}
