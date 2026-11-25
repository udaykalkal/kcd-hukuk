import { kayitAnahtari } from "../cekirdek/kayit";
import { birlestirildiMi } from "../sema/durumlar";
import { TUR } from "../sema/tur";
import { birlestirmeAdaylari, muvekkilTarafi, olasiCiftler, type OlasiCift, type Taraf } from "../alan/muvekkil";
import type { Magaza } from "./baglan";
import { tarafAdi } from "../alan/yazim";
import { eslesmemisGirdisi } from "./eslesmemisVeri";
import { depoKur } from "./komutlar";

/** The AYARLAR key that remembers the pairs a lawyer said are not the same person ("Aynı kişi değil"): one JSON list of `M-0081|M-0249`. */
export const AYRI_CIFTLER_ANAHTARI = "birlesmeyenCiftler";

/** The dismissed pairs the office has kept, from the connection file's AYARLAR. */
export function ayriCiftler(m: Magaza | null): string[] {
  const d = m?.baglanti?.ayarlar[AYRI_CIFTLER_ANAHTARI];
  return Array.isArray(d) ? d.filter((x): x is string => typeof x === "string") : [];
}

/** The names typed on rows that carry no müvekkil number (Gelir, Masraf, anlaşma, dosya), once each with its row count: what the import offers pairs from. */
export function yazilanAdlar(m: Magaza): { ad: string; sayi: number }[] {
  const sayac = new Map<string, number>();
  for (const r of eslesmemisGirdisi(m).satirlar) {
    if (r.silindi || r.muvekkilNo.trim() !== "" || r.etiket.trim() === "") continue;
    const ad = tarafAdi(r.etiket).deger;
    sayac.set(ad, (sayac.get(ad) ?? 0) + 1);
  }
  return [...sayac].map(([ad, sayi]) => ({ ad, sayi }));
}

/** The probable duplicate pairs of this session's store, minus the dismissed ones. Nothing is merged by looking. */
export function birlestirmeCiftleri(m: Magaza | null, bugun: string): OlasiCift[] {
  const d = m ? depoKur(m) : null;
  return d?.ok && m ? olasiCiftler(d.deger, { ayri: new Set(ayriCiftler(m)), bugun, etiketler: yazilanAdlar(m) }) : [];
}

/** Both sides of a pair chosen by hand, with their counts; null when either is not there or already merged. */
export function birlestirmeTaraflari(m: Magaza | null, ilk: string, ikinci: string, bugun: string): { a: Taraf; b: Taraf } | null {
  const d = m ? depoKur(m) : null;
  if (!d?.ok) return null;
  const a = muvekkilTarafi(d.deger, ilk, bugun);
  const b = muvekkilTarafi(d.deger, ikinci, bugun);
  return a && b && !birlestirildiMi(a.durum) && !birlestirildiMi(b.durum) ? { a, b } : null;
}

/** The müvekkil a lawyer can pick as the second record of a merge. */
export function birlestirmeSecenekleri(m: Magaza | null, no: string): { no: string; ad: string; pasif: boolean }[] {
  const d = m ? depoKur(m) : null;
  return d?.ok ? birlestirmeAdaylari(d.deger, no) : [];
}

/** True once the going record carries DURUM Birleştirildi: the run of merge commands has done its last part. */
export function birlestirmeBitti(m: Magaza | null, giden: string): boolean {
  const t = m?.dosyalar.muvekkil?.tablolar.find((x) => x.sekme.tur === TUR.muvekkil);
  const k = t?.okuma?.kayitlar.find((x) => kayitAnahtari(x.kayitNo) === kayitAnahtari(giden));
  return k !== undefined && birlestirildiMi((k.alanlar.durum?.ham ?? "").trim());
}
