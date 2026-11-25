import { katla } from "../ortak";
import type { BelgeSatiri } from "./liste";
import { trKarsilastir } from "../../cekirdek/sirala";

/**
 * The Belgeler list's own questions: which rows a search, a saved view and the filters leave, in what order, and what each
 * filter group offers with how many rows behind each value. Pure; the rows come from `belgeListesi`.
 */

export type BelgeGorunum = "hepsi" | "taslaklarim" | "kaydedilmedi" | "drive" | "sunuldu" | "hafta";
export type BelgeSira = "son" | "ad";

export interface BelgeSuzgec {
  sorgu: string;
  gorunum: BelgeGorunum;
  tur: string[];
  dosya: string[];
  muvekkil: string[];
  yazan: string[];
  kanal: string[];
}

export const BOS_BELGE_SUZGEC: BelgeSuzgec = { sorgu: "", gorunum: "hepsi", tur: [], dosya: [], muvekkil: [], yazan: [], kanal: [] };

export type BelgeAlani = "tur" | "dosya" | "muvekkil" | "yazan" | "kanal";
export const BELGE_ALANLARI: readonly BelgeAlani[] = ["tur", "dosya", "muvekkil", "yazan", "kanal"];

/** What a row holds for one filter group; "" means it has no value there and is not offered. */
function alanDegeri(s: BelgeSatiri, a: BelgeAlani): string {
  if (a === "tur") return s.tur.trim();
  if (a === "dosya") return s.dosyaEtiketi.trim();
  if (a === "muvekkil") return s.muvekkil.trim();
  if (a === "yazan") return s.kim.trim();
  return (s.kanal ?? "").trim();
}

/** The day of a "GG.AA.YYYY ..." cell as `YYYY-AA-GG`, "" when it is no date. */
function gunOku(neZaman: string): string {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(neZaman.trim());
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
}

/** The first day of "this week": today and the six days before it. */
function haftaBasi(bugunIso: string): string {
  const t = Date.parse(`${bugunIso}T00:00:00Z`);
  return Number.isNaN(t) ? "" : new Date(t - 6 * 86_400_000).toISOString().slice(0, 10);
}

function gorunumdeMi(s: BelgeSatiri, g: BelgeGorunum, bugunIso: string, ben: string): boolean {
  if (g === "hepsi") return true;
  if (g === "kaydedilmedi") return s.durum === "Kaydedilmedi";
  if (g === "drive") return s.durum === "Taslak";
  if (g === "sunuldu") return s.durum === "Gönderildi";
  if (g === "taslaklarim") return s.durum !== "Gönderildi" && ben !== "" && katla(s.kim) === katla(ben);
  // an unsaved draft is this session's own work: always "this week"
  if (s.durum === "Kaydedilmedi") return true;
  const gun = gunOku(s.neZaman);
  return gun !== "" && gun >= haftaBasi(bugunIso) && gun <= bugunIso;
}

/** Rows that pass the search, the saved view and every filter group except `haric` (the group whose options are being counted). */
function uyanlar(satirlar: readonly BelgeSatiri[], f: BelgeSuzgec, bugunIso: string, ben: string, haric?: BelgeAlani): BelgeSatiri[] {
  const ara = f.sorgu.trim() ? katla(f.sorgu) : "";
  return satirlar.filter((s) => {
    if (!gorunumdeMi(s, f.gorunum, bugunIso, ben)) return false;
    if (ara && !katla([s.ad, s.dosyaEtiketi, s.dosya ?? "", s.muvekkil, s.tur].join(" ")).includes(ara)) return false;
    for (const a of BELGE_ALANLARI) {
      if (a !== haric && f[a].length > 0 && !f[a].includes(alanDegeri(s, a))) return false;
    }
    return true;
  });
}

export function belgeSuz(satirlar: readonly BelgeSatiri[], f: BelgeSuzgec, bugunIso: string, ben: string): BelgeSatiri[] {
  return uyanlar(satirlar, f, bugunIso, ben);
}

/** "son": the order the rows came in (unsaved drafts, then newest first); "ad": by name in Turkish order. */
export function belgeSirala(satirlar: readonly BelgeSatiri[], sira: BelgeSira): BelgeSatiri[] {
  return sira === "ad" ? [...satirlar].sort((a, b) => trKarsilastir(a.ad, b.ad)) : [...satirlar];
}

/** The values one filter group offers, each with how many rows it would leave under the other filters; chosen values stay listed. */
export function belgeSecenekleri(satirlar: readonly BelgeSatiri[], f: BelgeSuzgec, alan: BelgeAlani, bugunIso: string, ben: string): { deger: string; adet: number }[] {
  const sayac = new Map<string, number>();
  for (const s of satirlar) {
    const v = alanDegeri(s, alan);
    if (v !== "") sayac.set(v, 0);
  }
  for (const v of f[alan]) if (!sayac.has(v)) sayac.set(v, 0);
  for (const s of uyanlar(satirlar, f, bugunIso, ben, alan)) {
    const v = alanDegeri(s, alan);
    if (v !== "") sayac.set(v, (sayac.get(v) ?? 0) + 1);
  }
  return [...sayac.entries()].sort((a, b) => trKarsilastir(a[0], b[0])).map(([deger, adet]) => ({ deger, adet }));
}
