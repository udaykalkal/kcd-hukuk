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

type EslesmemisTur = keyof EslesmemisSonucu["turler"];

const topla = (a: Record<string, number>, b: Record<string, number>): Record<string, number> => {
  const c = { ...a };
  for (const [k, v] of Object.entries(b)) c[k] = (c[k] ?? 0) + v;
  return c;
};

/**
 * The Eşleşmemiş list as the count of its button counts it: only the rows dated on or after the office's clean start date. THE one
 * function (2.22.2): the count of every line and badge (`eslesmemisSayilari`) and the window's list are both read from what this returns,
 * so a line with N opens a window with N. Each group keeps its own rows, totals and years; a group or a kind with nothing left is dropped.
 * The older rows are one press away ("Eski kayıtlar").
 */
export function yalnizYeniler(l: EslesmemisSonucu, baslangic: string): EslesmemisSonucu {
  const turler: EslesmemisSonucu["turler"] = {};
  for (const t of Object.keys(l.turler) as EslesmemisTur[]) {
    const v = l.turler[t];
    if (!v) continue;
    const gruplar = v.gruplar.flatMap((g) => {
      const satirlar = g.satirlar.filter((r) => eslesmemisSatiriYeniMi(r, baslangic));
      if (satirlar.length === 0) return [];
      const toplam = satirlar.reduce((a, r) => topla(a, r.tutar), {} as Record<string, number>);
      const avans = satirlar.reduce((a, r) => (r.avans ? topla(a, r.avans) : a), {} as Record<string, number>);
      const yillar = [...new Set(satirlar.map((r) => (gunuCoz(r.tarih) !== "" ? gunuCoz(r.tarih).slice(0, 4) : (r.donem ?? "").slice(0, 4))).filter(Boolean))].sort();
      return [{ ...g, satirlar, satir: satirlar.length, toplam, ...(Object.keys(avans).length > 0 ? { avans } : {}), yillar: yillar.length > 0 ? yillar : g.yillar }];
    });
    if (gruplar.length === 0) continue;
    turler[t] = { ...v, gruplar, satir: gruplar.reduce((n, g) => n + g.satir, 0), toplam: gruplar.reduce((a, g) => topla(a, g.toplam), {} as Record<string, number>) };
  }
  return { ...l, turler, toplamSatir: Object.values(turler).reduce((n, v) => n + (v?.satir ?? 0), 0) };
}

/** How many rows of one kind wait for a müvekkil: all of them, and how many of those the list shows by default (`yalnizYeniler`). */
export function eslesmemisSayilari(l: EslesmemisSonucu | null, tur: "tahsilat" | "masraf" | "anlasma" | "dosya", baslangic: string): { toplam: number; yeni: number } {
  if (!l) return { toplam: 0, yeni: 0 };
  return { toplam: l.turler[tur]?.satir ?? 0, yeni: yalnizYeniler(l, baslangic).turler[tur]?.satir ?? 0 };
}

/** What the clean start date took out of the reminders (missing-information items of older records), for the "Eski kayıtlar" list. */
export function eskiKayitlariKur(m: Magaza, durum: { kim: string; bekleyen: readonly BekleyenOge[]; pasifler: readonly { kayitNo: string; tur: string }[] }, simdi: Date) {
  return eskiKayitlar(bugunVeriKur(m, durum), { simdi, filtre: "herkes", baslangic: temizBaslangic(m) });
}
