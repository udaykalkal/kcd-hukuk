import { adCiftleri, kelimeIndeksiKur, kismiIndeksiKur, temizAd } from "../aktarim/eslesme";
import { eslesmemisGrupla, type EslesmemisSatir } from "../aktarim/eslesmemis";
import { etiketAnahtari, oneriBul, yaziAnahtari } from "../aktarim/oneri";
import type { EslesmemisGrup, Oneri } from "../aktarim/tip";
import { donemBul } from "../../cekirdek/donem";
import { tarafAdi } from "../yazim";
import { anahtar } from "../yazim/harf";

export type EslesmemisTur = "tahsilat" | "masraf" | "anlasma" | "dosya";
export const ESLESMEMIS_TURLERI: readonly EslesmemisTur[] = ["tahsilat", "masraf", "anlasma", "dosya"];

/** One row of Gelir, Masraf, an anlaşma or a dosya as the list needs it; the session builds it from the tables. */
export interface EslesmemisGirdiSatiri {
  tur: EslesmemisTur;
  kayitNo: string;
  /** The MÜVEKKİL NO cell (the first number). */
  muvekkilNo: string;
  /** The MÜVEKKİL cell: the name as typed. */
  etiket: string;
  dosyaNo: string;
  tarih: string;
  /** The AY column as typed ("Şubat 2026"): the time of a row that has no date. */
  ay?: string;
  aciklama: string;
  /** Money in kuruş by currency (net, gider, tutar); an avans of the masraf ledger apart. */
  tutar: Record<string, number>;
  avans?: Record<string, number>;
  /** A removed row is not listed. */
  silindi: boolean;
  /** "Tabloda yazan": the sheet's own words of the row, built by `eslesmeNotu`. */
  not?: string;
}

export interface EslesmemisGirdi {
  satirlar: readonly EslesmemisGirdiSatiri[];
  muvekkiller: readonly { kayitNo: string; ad: string; digerAdlar: readonly string[] }[];
  /** Every dosya with its müvekkil numbers and the names of its karşı taraf. */
  dosyalar: readonly { kayitNo: string; muvekkiller: readonly string[]; karsi: readonly string[] }[];
  /** The parties named on a dosya's hearings (davacı, davalı). */
  taraflar: readonly { dosya: string; ad: string }[];
}

export interface EslesmemisSatirSonucu extends EslesmemisSatir {
  tur: EslesmemisTur;
  kayitNo: string;
}

export interface EslesmemisGrupSonucu extends EslesmemisGrup {
  /** The müvekkil's name the suggestion points to. */
  oneriAdi?: string;
  satirlar: EslesmemisSatirSonucu[];
}

export interface EslesmemisSonucu {
  /** Per kind, the groups by typed name, biggest total first. */
  turler: Partial<Record<EslesmemisTur, { satir: number; toplam: Record<string, number>; gruplar: EslesmemisGrupSonucu[] }>>;
  /** All rows of every kind. */
  toplamSatir: number;
}

/** The müvekkil a row's name fits with certainty (exact name, also without the company kind and among the other names), or null. */
function kesinMuvekkil(etiket: string, g: EslesmemisGirdi): string | null {
  const a = anahtar(etiket);
  const tam = g.muvekkiller.filter((m) => [m.ad, ...m.digerAdlar].some((x) => anahtar(x) === a));
  if (tam.length === 1) return tam[0]?.kayitNo ?? null;
  const t = temizAd(etiket);
  const ayni = t === "" ? [] : g.muvekkiller.filter((m) => temizAd(m.ad) === t || m.digerAdlar.some((x) => temizAd(x) === t));
  return ayni.length === 1 ? (ayni[0]?.kayitNo ?? null) : null;
}

/**
 * The rows that are not tied to a müvekkil, as the program lists them (Mali › Eşleşmemiş): an empty MÜVEKKİL NO, no exact name of one
 * müvekkil, no dosya number whose müvekkil it could take. Grouped by the typed name (folded), each group with its count, totals, years,
 * its rows and, when one of the weaker steps finds exactly one candidate, the program's suggestion. One implementation with the import.
 */
export function eslesmemisKayitlar(g: EslesmemisGirdi): EslesmemisSonucu {
  const adlar = new Map(g.muvekkiller.map((m) => [m.kayitNo, m.ad]));
  const dosyaMuv = new Map(g.dosyalar.map((d) => [d.kayitNo, d.muvekkiller[0] ?? ""]));
  const indeksKayitlari = g.muvekkiller.map((m) => ({ id: m.kayitNo, ad: m.ad, digerAdlar: [...m.digerAdlar] }));
  const kismiAra = kismiIndeksiKur(indeksKayitlari);
  const kelimeAra = kelimeIndeksiKur(indeksKayitlari);
  const ciftler = new Set(adCiftleri(g.muvekkiller.map((m) => ({ id: m.kayitNo, ad: m.ad }))).map(([a, b]) => (a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`)));
  const karsi = new Map(g.dosyalar.map((d) => [d.kayitNo, new Set(d.karsi.map(etiketAnahtari))]));
  const taraf = new Map<string, { dosya: string; muvekkil: string }[]>();
  for (const t of g.taraflar) {
    const m = dosyaMuv.get(t.dosya);
    const a = etiketAnahtari(t.ad);
    if (!m || a === "" || karsi.get(t.dosya)?.has(a)) continue;
    const l = taraf.get(a) ?? [];
    if (!l.some((x) => x.dosya === t.dosya)) l.push({ dosya: t.dosya, muvekkil: m });
    taraf.set(a, l);
  }
  const baglam = { kismiAra, kelimeAra, tarafDosyalari: (ad: string) => taraf.get(etiketAnahtari(ad)) ?? [], ciftVar: (a: string, b: string) => ciftler.has(a < b ? `${a}|${b}` : `${b}|${a}`) };

  const turler: EslesmemisSonucu["turler"] = {};
  let toplamSatir = 0;
  for (const tur of ESLESMEMIS_TURLERI) {
    const satirlar: EslesmemisSatirSonucu[] = [];
    for (const r of g.satirlar) {
      if (r.tur !== tur || r.silindi || r.muvekkilNo.trim() !== "") continue;
      const etiket = r.etiket.trim() === "" ? "" : tarafAdi(r.etiket).deger;
      if (tur !== "dosya" && r.dosyaNo && (dosyaMuv.get(r.dosyaNo) ?? "") !== "") continue;
      if (etiket !== "" && kesinMuvekkil(etiket, g) !== null) continue;
      const oneri: Oneri | undefined = oneriBul(etiket, baglam);
      const dn = donemBul(r.tarih, r.ay ?? "");
      const gorunen = r.tarih || (r.ay ?? "").trim();
      satirlar.push({ id: r.kayitNo, tur, kayitNo: r.kayitNo, etiket, ...(gorunen ? { tarih: gorunen } : {}), ...(dn.donem ? { donem: dn.donem } : {}), ...(r.aciklama ? { aciklama: r.aciklama } : {}), tutar: r.tutar, ...(r.avans ? { avans: r.avans } : {}), ...(r.dosyaNo ? { dosya: r.dosyaNo } : {}), ...(oneri ? { oneri } : {}), ...(r.not ? { not: r.not } : {}) });
    }
    if (satirlar.length === 0) continue;
    const grupla = eslesmemisGrupla(satirlar);
    turler[tur] = {
      satir: grupla.satir,
      toplam: grupla.toplam,
      gruplar: grupla.gruplar.map((gr) => ({
        ...gr,
        ...(gr.oneri && adlar.get(gr.oneri.muvekkil) ? { oneriAdi: adlar.get(gr.oneri.muvekkil) ?? "" } : {}),
        satirlar: satirlar.filter((s) => yaziAnahtari(s.etiket) === yaziAnahtari(gr.etiket)),
      })),
    };
    toplamSatir += satirlar.length;
  }
  return { turler, toplamSatir };
}
