import { liraMetni, type Kurus } from "../../../cekirdek/para";
import type { HesapBaglami, Oneri, OneriSatiri } from "../../../alan/dosya/sorguHesapBaglami";

/** What the file knows for sure, ready to be the starting values of the form, each with its source line. */
export function kesinler(b: HesapBaglami): { alanlar: Record<string, string>; kaynaklar: Record<string, string> } {
  const k = b.dosya ? b.oneriler.filter((o) => o.tur === "kesin") : [];
  return { alanlar: Object.fromEntries(k.map((o) => [o.alan, o.deger])), kaynaklar: Object.fromEntries(k.map((o) => [o.alan, o.kaynak])) };
}

/** Everything else the file offers (a rule's answer, rows of a record): shown only when asked for, never typed in by itself. */
export function ekBilgiler(b: HesapBaglami): Oneri[] {
  return b.dosya ? b.oneriler.filter((o) => o.tur !== "kesin") : [];
}

/** The amounts of the ticked rows added up; a row that holds no amount adds nothing. */
export function secilenToplam(satirlar: readonly OneriSatiri[], secili: ReadonlySet<string>): number {
  return satirlar.reduce((t, s) => t + (secili.has(s.kayitNo) && s.tutar !== null ? s.tutar : 0), 0);
}

/** A row of the file written as a row of the form's list, cell by cell, by the columns' names. */
export function satirdanListe(s: OneriSatiri, sutunlar: readonly { ad: string }[]): string[] {
  return sutunlar.map((c) => (c.ad === "tarih" ? s.tarih : c.ad === "tutar" ? (s.tutar === null ? "" : liraMetni(s.tutar as Kurus)) : c.ad === "evre" ? (s.evre ?? "") : ""));
}

/** The hints of the fields as ONE quiet paragraph: a sentence two hints share is said once, at the end. */
export function ipucuMetni(ipuclari: readonly { metin: string }[]): string {
  const cumleler = ipuclari.flatMap((i) => i.metin.split(/(?<=\.)\s+/).filter(Boolean));
  const sayi = (c: string) => cumleler.filter((x) => x === c).length;
  const tek = cumleler.filter((c) => sayi(c) === 1);
  const ortak = [...new Set(cumleler.filter((c) => sayi(c) > 1))];
  return [...tek, ...ortak].join(" ");
}
