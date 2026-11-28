import { kayitAnahtari } from "../../cekirdek/kayit";
import type { Deger, KayitNo } from "../../cekirdek/kayit";
import type { OkunanKayit } from "../../veri/oku";
import type { Adim } from "../../veri/plan";
import { baglantilar, metin, yazAdimi, type Baglam, type DosyaDeposu, type Tablo } from "../dosya/depo";
import { reddet, tarihGecerli, trTarih, type KomutSonuc } from "../ortak";

const GUN = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"] as const;

/** `2026-12-10` → `Perşembe`. */
export const gunAdi = (iso: string): string => GUN[new Date(`${iso}T12:00:00Z`).getUTCDay()] ?? "";

/** A hearing as the planners need it, wherever it lives: DURUŞMALAR, or a BİTEN tab kept from before (`biten`). */
export interface Durusma {
  kayit: OkunanKayit;
  tablo: Tablo;
  biten: boolean;
  tarih: string;
  saat: string;
}

const iso = (k: OkunanKayit): string => (typeof k.alanlar.tarih?.deger === "string" ? k.alanlar.tarih.deger : "");
const saatMetni = (k: OkunanKayit): string => (typeof k.alanlar.saat?.deger === "string" ? k.alanlar.saat.deger : "");

/** Every live hearing of the hearing file: DURUŞMALAR first, then each old BİTEN year. Past or upcoming is told by the date alone. */
export function durusmalar(d: DosyaDeposu): Durusma[] {
  const cikti: Durusma[] = [];
  const ekle = (t: Tablo | undefined, biten: boolean) => {
    for (const k of t?.kayitlar ?? []) cikti.push({ kayit: k, tablo: t as Tablo, biten, tarih: iso(k), saat: saatMetni(k) });
  };
  ekle(d.durusma, false);
  for (const b of d.biten) ekle(b.tablo, true);
  return cikti;
}

export const durusmaBul = (d: DosyaDeposu, no: string): Durusma | undefined => durusmalar(d).find((x) => kayitAnahtari(x.kayit.kayitNo) === kayitAnahtari(no));
export const sonucluMu = (k: OkunanKayit): boolean => metin(k, "sonuc") !== "" || metin(k, "sonucTur") !== "";

/** The next free `E-NNNN-<device tag>`: one past the highest E number in any hearing tab, the retired ones and the floor. */
export function sonrakiDurusmaNo(d: DosyaDeposu): string {
  const sayilar = [d.tavan.E];
  for (const x of durusmalar(d)) sayilar.push(Number(/^E-(\d+)/i.exec(x.kayit.kayitNo)?.[1] ?? 0));
  for (const no of d.emekli.durusma) sayilar.push(Number(/^E-(\d+)/i.exec(no)?.[1] ?? 0));
  return `E-${String(Math.max(...sayilar) + 1).padStart(4, "0")}-${d.cihazEki}`;
}

/**
 * The checks every hearing command shares: a real date, a time or none, and an unusual date
 * or hour refused unless the lawyer said "Yine de kaydet". `ek` are further reasons a command asks the same for.
 */
export function tarihKontrol(tarih: string, saat: string | undefined, kuskuOnay: boolean | undefined, bugun: string, ek: readonly string[] = []): KomutSonuc | null {
  if (!tarihGecerli(tarih, bugun, false)) return reddet("tarih_gecersiz", ["tarih"]);
  if (saat !== undefined && saat !== "") {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(saat);
    if (!m) return reddet("saat_gecersiz", ["saat"]);
  }
  const neden: string[] = [...ek];
  const gun = new Date(`${tarih}T12:00:00Z`).getUTCDay();
  if (gun === 0 || gun === 6) neden.push("duruşma hafta sonuna düşüyor");
  const yil = Number(tarih.slice(0, 4));
  const bu = Number(bugun.slice(0, 4));
  if (yil > bu + 1 || yil < bu - 3) neden.push(`yıl olağan dışı (${yil})`);
  const saatSayi = saat ? Number(saat.slice(0, 2)) : null;
  if (saat && saatSayi !== null && (saatSayi < 7 || saatSayi > 20)) neden.push(`saat olağan dışı (${saat})`);
  if (neden.length && !kuskuOnay) return reddet("durusma_olagan_disi", ["tarih"], { neden: neden.join(", ") });
  return null;
}

/** Another hearing of the same dosya at the same day and hour (the one being changed does not count). */
export function cakisiyor(d: DosyaDeposu, dosya: string, tarih: string, saat: string, haric?: string): boolean {
  return durusmalar(d).some((x) => kayitAnahtari(x.kayit.kayitNo) !== (haric ? kayitAnahtari(haric) : "") && baglantilar(x.kayit, "dosya").some((n) => kayitAnahtari(n) === kayitAnahtari(dosya)) && x.tarih === tarih && x.saat === saat);
}

/** The text of the dosya list's DURUŞMA TARİHİ: the earliest hearing from today on that has no result. */
export function sonrakiDurusmaMetni(liste: readonly { dosya: string; tarih: string; saat: string; sonuclu: boolean }[], dosya: string, bugun: string): string {
  const aday = liste
    .filter((x) => kayitAnahtari(x.dosya) === kayitAnahtari(dosya) && x.tarih >= bugun && !x.sonuclu)
    .sort((a, b) => `${a.tarih} ${a.saat}`.localeCompare(`${b.tarih} ${b.saat}`))[0];
  return aday ? `${trTarih(aday.tarih)}${aday.saat ? ` ${aday.saat}` : ""}` : "";
}

/** The hearings as the sheet will hold them after a plan: `degisim` can change, add or remove one. */
export type Gorunum = { kayitNo: string; dosya: string; tarih: string; saat: string; sonuclu: boolean };

export function gorunumler(d: DosyaDeposu): Gorunum[] {
  return durusmalar(d).map((x) => ({ kayitNo: x.kayit.kayitNo, dosya: baglantilar(x.kayit, "dosya")[0] ?? "", tarih: x.tarih, saat: x.saat, sonuclu: sonucluMu(x.kayit) }));
}

/** The mirror step: the dosya row's DURUŞMA TARİHİ follows the hearings, written only when it changes. */
export function yansiAdimi(ctx: Baglam, dosyaNo: string, sonra: readonly Gorunum[], dosyaBulucu: (n: string) => { kayit: OkunanKayit; tablo: Tablo; tur?: string } | null): Adim | null {
  const b = dosyaBulucu(dosyaNo);
  // an enforcement list keeps its letter-delivery notes in that column: the hearing day is never written over them (N-03)
  if (!b || b.tur === "icra") return null;
  return yazAdimi(b.tablo, b.kayit, { sonraki: sonrakiDurusmaMetni(sonra, dosyaNo, ctx.bugun) });
}

export type Hucreler = Record<string, Deger>;
export const kayitNoDeger = (s: string): KayitNo => s as KayitNo;
