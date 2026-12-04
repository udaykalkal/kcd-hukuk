/**
 * The büro switch: which records belong to the büro the lawyer works in. A dosya belongs to one büro; an older record that
 * names two is listed for a choice and shows under both until then. An empty cell, or a code no büro row has, counts as the
 * main büro's, so no record is ever hidden under every choice.
 */
import { kayitAnahtari } from "../../cekirdek/kayit";
import { baslikNorm } from "../../cekirdek/metin";
import type { BugunVeri } from "../bugun/sorgular";

export interface BuroDurumu {
  /** The chosen büro's code; empty = Hepsi. */
  secili: string;
  /** The main büro's code. */
  ana: string;
  /** Every büro code the office has, closed ones too. */
  kodlar: readonly string[];
}

export const buroKodlari = (hucre: string): string[] => hucre.split(/[+;,]/).map((x) => x.trim()).filter(Boolean);

export function buroIcinde(hucre: string | undefined, d: BuroDurumu): boolean {
  if (!d.secili) return true;
  const bilinen = new Set(d.kodlar.map(baslikNorm));
  const kodlar = buroKodlari(hucre ?? "").map(baslikNorm).filter((k) => bilinen.has(k));
  return (kodlar.length === 0 ? [baslikNorm(d.ana)] : kodlar).includes(baslikNorm(d.secili));
}

/** The first büro a cell names; empty when it names none. */
export const ilkBuro = (hucre: string | undefined): string => buroKodlari(hucre ?? "")[0] ?? "";

/** Two different büros on one record: it waits for a choice. */
export const ikiBurolu = (hucre: string | undefined): boolean => new Set(buroKodlari(hucre ?? "").map(baslikNorm)).size > 1;

/** The numbers (as `kayitAnahtari` writes them) of the dosyalar and müvekkiller that are not the chosen büro's. */
export interface BuroDisi {
  dosya: ReadonlySet<string>;
  muvekkil: ReadonlySet<string>;
}

/** Whether a record number, however its cell spells it, is one the chosen büro leaves out. No number is nobody's. */
export const buroDisinda = (kume: ReadonlySet<string>, no: string | null | undefined): boolean => Boolean(no) && kume.has(kayitAnahtari(no ?? ""));

/** Of the page data, what the chosen büro holds (`icinde`) or what it leaves out (`disinda`). A line tied to no dosya is nobody's and stays inside. */
export function buroluVeri(v: BugunVeri, disi: BuroDisi): { icinde: BugunVeri; disinda: BugunVeri } {
  const ayir = <T>(liste: readonly T[], disMi: (x: T) => boolean): [T[], T[]] => [liste.filter((x) => !disMi(x)), liste.filter(disMi)];
  const [dosyalar, dDosyalar] = ayir(v.dosyalar, (x) => buroDisinda(disi.dosya, x.kayitNo));
  const [durusmalar, dDurusmalar] = ayir(v.durusmalar, (x) => buroDisinda(disi.dosya, x.dosya));
  const [sureler, dSureler] = ayir(v.sureler, (x) => buroDisinda(disi.dosya, x.dosya));
  const [gorevler, dGorevler] = ayir(v.gorevler, (x) => buroDisinda(disi.dosya, x.dosya));
  const [muvekkiller] = ayir(v.muvekkiller, (x) => buroDisinda(disi.muvekkil, x.kayitNo));
  const [etkinlikler] = ayir(v.etkinlikler, (x) => buroDisinda(disi.dosya, x.dosya));
  return {
    icinde: { ...v, dosyalar, durusmalar, sureler, gorevler, muvekkiller, etkinlikler },
    // the left-out side keeps every dosya and client, so its lines can still be named
    disinda: { ...v, dosyalar: [...dDosyalar, ...dosyalar], durusmalar: dDurusmalar, sureler: dSureler, gorevler: dGorevler },
  };
}

/** The colours a new büro is offered, in order; the first one no büro has yet is preselected. */
export const BURO_RENKLERI = ["#2f6f4e", "#8a4b08", "#6b3fa0", "#0f6d7a", "#a3333d"] as const;
export const yeniBuroRengi = (kullanilan: readonly string[]): string => BURO_RENKLERI.find((r) => !kullanilan.some((k) => k.toLowerCase() === r)) ?? BURO_RENKLERI[0];

/** The roles of a büro's own Drive folders, as the folder rows write them. */
export const BURO_KLASOR_ROLU = { muvekkil: "müvekkil kökü", sablon: "uygulama şablonları" } as const;

/** What one büro has bound: its calendars and its two folders (empty = none). */
export interface BuroYerleri {
  durusma: string;
  gorev: string;
  muvekkil: string;
  sablon: string;
}

export interface BuroBaglantisi {
  takvimler: Readonly<Record<string, { durusma?: string; gorev?: string }>>;
  klasorler: readonly { rol: string; buro: string; id: string; ad: string; yazma: boolean }[];
  saltOkunur: readonly string[];
}

const buKlasor = (b: BuroBaglantisi, kod: string, rol: string) => b.klasorler.find((k) => baslikNorm(k.buro) === baslikNorm(kod) && baslikNorm(k.rol) === baslikNorm(rol) && k.id);
const buTakvim = (b: BuroBaglantisi, kod: string) => Object.entries(b.takvimler).find(([k]) => baslikNorm(k) === baslikNorm(kod))?.[1] ?? {};

export function buroYerleri(b: BuroBaglantisi, kod: string): BuroYerleri {
  const t = buTakvim(b, kod);
  const klasor = (rol: string) => {
    const k = buKlasor(b, kod, rol);
    return k ? k.ad || k.id : "";
  };
  return { durusma: t.durusma ?? "", gorev: t.gorev ?? "", muvekkil: klasor(BURO_KLASOR_ROLU.muvekkil), sablon: klasor(BURO_KLASOR_ROLU.sablon) };
}

/** What still keeps a büro from working fully, in the words of its settings line. The template folder is optional. */
export function buroEksikleri(b: BuroBaglantisi, kod: string, calisan: number): string[] {
  const salt = new Set(b.saltOkunur);
  const t = buTakvim(b, kod);
  const out: string[] = [];
  for (const [id, ad] of [[t.durusma, "Duruşma takvimi"], [t.gorev, "Görev takvimi"]] as const) {
    if (!id) out.push(`${ad} bağlı değil`);
    else if (salt.has(id)) out.push(`${ad} yalnız okunur`);
  }
  const k = buKlasor(b, kod, BURO_KLASOR_ROLU.muvekkil);
  if (!k) out.push("Müvekkil klasörü bağlı değil");
  else if (!k.yazma) out.push("Müvekkil klasörü yalnız okunur");
  if (calisan === 0) out.push("Çalışan seçilmedi");
  return out;
}
