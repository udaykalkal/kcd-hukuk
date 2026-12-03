import { eskiKayitlar } from "../alan/bugun/sorgular";
import type { EslesmemisSonucu } from "../alan/eslesmemis";
import { AYAR_ANAHTARI, baslangicOku, gunuCoz, yeniMi } from "../alan/temiz/baslangic";
import type { Magaza } from "./baglan";
import type { BekleyenOge } from "./bekleyen";
import { bugunVeriKur } from "./bugunVeri";

/** The AYARLAR key of the clean start date. */
export { AYAR_ANAHTARI, gunuCoz };

/** The office's clean start date as the session holds it (the default when none is stored). One reader for every screen. */
export function temizBaslangic(m: Magaza | null): string {
  return baslangicOku(m?.baglanti?.ayarlar[AYAR_ANAHTARI]);
}

/** A row of the Eşleşmemiş list is new when its date, or failing that its month, is on or after the start date. */
export function eslesmemisSatiriYeniMi(r: { tarih?: string; donem?: string }, baslangic: string): boolean {
  if (gunuCoz(r.tarih) !== "") return yeniMi(r.tarih, baslangic);
  return r.donem !== undefined && r.donem > baslangic.slice(0, 7);
}

/** How many rows of one kind wait for a müvekkil: all of them, and how many of those are new by the clean start date. */
export function eslesmemisSayilari(l: EslesmemisSonucu | null, tur: "tahsilat" | "masraf" | "anlasma" | "dosya", baslangic: string): { toplam: number; yeni: number } {
  const t = l?.turler[tur];
  if (!t) return { toplam: 0, yeni: 0 };
  let yeni = 0;
  for (const g of t.gruplar) for (const r of g.satirlar) if (eslesmemisSatiriYeniMi(r, baslangic)) yeni++;
  return { toplam: t.satir, yeni };
}

/** What the clean start date took out of the reminders (missing-information items of older records), for the "Eski kayıtlar" list. */
export function eskiKayitlariKur(m: Magaza, durum: { kim: string; bekleyen: readonly BekleyenOge[]; pasifler: readonly { kayitNo: string; tur: string }[] }, simdi: Date) {
  return eskiKayitlar(bugunVeriKur(m, durum), { simdi, filtre: "herkes", baslangic: temizBaslangic(m) });
}
