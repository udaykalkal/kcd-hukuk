import type { Getir } from "../google/oauth";

/** The page's way of asking the relay (the same shape the other services take). */
export type OranGetir = Getir;
import type { TabloGorunumu } from "./resmiGirdi";

/** What the relay keeps of the official rate service: never the key, only its last four characters. */
export interface OranOnerisi {
  tablo: string;
  /** The day it is in force from (YYYY-MM-DD); for an index, the first day of its month. */
  a: string;
  b: number;
  /** "TCMB EVDS · <seri>" */
  kaynak: string;
}
export interface OranDurumu {
  acik: boolean;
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
const BESLENEN = ["ticari-avans", "tufe", "yi-ufe", "tufe-yillik", "ufe-yillik", "tufe-ortalama"];

const KOK = "/aktarici/oran";

async function iste(getir: Getir, yol: string, yontem: "GET" | "POST", govde?: unknown): Promise<OranDurumu | null> { // katman: baslik-degil
  try {
    const y = await getir(`${KOK}/${yol}`, { method: yontem, headers: govde === undefined ? {} : { "content-type": "application/json" }, ...(govde === undefined ? {} : { body: JSON.stringify(govde) }) });
    if (y.status !== 200) return null;
    const g = (await y.json()) as Partial<OranDurumu>;
    return { acik: g.acik === true, ...(typeof g.anahtarli === "boolean" ? { anahtarli: g.anahtarli } : {}), ...(Array.isArray(g.okunan) ? { okunan: g.okunan } : {}), son4: g.son4 ?? "", sonKontrol: g.sonKontrol ?? null, hata: g.hata ?? null, oneriler: Array.isArray(g.oneriler) ? g.oneriler : [] };
  } catch {
    return null;
  }
}

/** Null when the relay does not answer (not a yönetici, not at the host): the screen then shows nothing. */
export const oranDurumuOku = (getir: Getir) => iste(getir, "durum", "GET");
export const oranAnahtariKoy = (getir: Getir, anahtar: string) => iste(getir, "anahtar", "POST", { anahtar }); // katman: baslik-degil
/** Asks the relay to fetch now; `mevcut` lets it leave out what the tables already hold. */
export const oranKontrolEt = (getir: Getir, mevcut: Record<string, { a: string; b: number }[]>) => iste(getir, "kontrol", "POST", { mevcut }); // katman: baslik-degil

const sayi = (metin: string): number => Number(metin.replace(",", "."));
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
  komut: "resmiTabloSatirEkle" | "resmiTabloSatirDuzelt";
  girdi: { tablo: string; a: string; b: string; kaynak: string; eskiA?: string };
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
    if (!t || yoksayilan.has(oneriAnahtari(o))) continue;
    const son = t.satirlar.reduce((m, s) => (s.a > m ? s.a : m), "");
    const ayni = t.satirlar.find((s) => s.a === o.a);
    const endeks = t.tanim.birim === "endeks";
    if (!(o.a > son || (ayni && sayi(ayni.b) !== o.b))) continue;
    const deger = yazi(o.b, endeks);
    const kaynak = o.kaynak.endsWith(" · hesaplandı") ? o.kaynak : (o.kaynak.split(" · ")[0] ?? o.kaynak);
    satirlar.push({
      anahtar: oneriAnahtari(o),
      baslik: `${t.tanim.baslik} · ${endeks ? deger : `%${deger}`}`,
      alt: `${endeks ? "Dönem" : "Yürürlük"} ${endeks ? gg(o.a).slice(3) : gg(o.a)} · Kaynak ${kaynak}`,
      komut: ayni && o.a <= son ? "resmiTabloSatirDuzelt" : "resmiTabloSatirEkle",
      girdi: { tablo: o.tablo, a: gg(o.a), b: deger, kaynak: o.kaynak, ...(ayni && o.a <= son ? { eskiA: o.a } : {}) },
    });
  }
  return satirlar;
}

/** One proposal's identity: a newer day or another value is a different proposal, so a set-aside one comes back then. */
export const oneriAnahtari = (o: OranOnerisi): string => `${o.tablo}|${o.a}|${o.b}`;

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
