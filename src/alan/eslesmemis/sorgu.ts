import { adCiftleri, kelimeIndeksiKur, kismiIndeksiKur } from "../aktarim/eslesme";
import { eslesmemisGrupla, type EslesmemisSatir } from "../aktarim/eslesmemis";
import { ciftBaglantisi, kesinBaglamKur, kesinEslesme, type KesinSonuc } from "../aktarim/kesin";
import { etiketAnahtari, oneriBul, yaziAnahtari } from "../aktarim/oneri";
import type { EslesmemisGrup, Oneri } from "../aktarim/tip";
import { donemBul } from "../../cekirdek/donem";
import { tarafAdi } from "../yazim";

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
  /** Where the row is in the tables (tab, sheet row, link): said in words, the cell references stay in `not`. */
  yer?: { sekme: string; satir: number; baglanti?: string };
  /** "Tabloda yazan": the sheet's own words of the row, built by `eslesmeNotu`. */
  not?: string;
}

export interface EslesmemisGirdi {
  satirlar: readonly EslesmemisGirdiSatiri[];
  muvekkiller: readonly { kayitNo: string; ad: string; digerAdlar: readonly string[]; /** The DURUM cell: a pasif, silindi or Birleştirildi record is no candidate of an automatic tie. */ durum?: string }[];
  /** The pairs a person rejected (`redAnahtari`): never tied automatically again. */
  reddedilen?: readonly string[];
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

/** The rows the program tied by itself (`kesin_oneri`), grouped by the typed name, for a person to confirm or reject. */
export interface OtomatikGrupSonucu extends EslesmemisGrup {
  muvekkilNo: string;
  muvekkilAdi: string;
  neden: string;
  satirlar: EslesmemisSatirSonucu[];
}

export interface OtomatikTur {
  satir: number;
  toplam: Record<string, number>;
  gruplar: OtomatikGrupSonucu[];
}

export interface EslesmemisSonucu {
  /** Per kind, the groups by typed name, biggest total first. */
  turler: Partial<Record<EslesmemisTur, { satir: number; toplam: Record<string, number>; gruplar: EslesmemisGrupSonucu[] }>>;
  /** All rows of every kind. */
  toplamSatir: number;
  /** The rows tied by the program from an unambiguous suggestion, per kind (still on the sheet without a number). */
  otomatik: Partial<Record<EslesmemisTur, OtomatikTur>>;
  otomatikSatir: number;
  /** `<kind>|<kayıt no>` → the müvekkil every row that carries no number is read under: exact name and automatic tie. The one decision the Mali queries use. */
  harita: ReadonlyMap<string, KesinSonuc>;
}

const inaktif = (d: string | undefined): boolean => /^(pasif|silindi|emekli|birle[sş]tirildi)/i.test((d ?? "").trim());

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

  const kesin = kesinBaglamKur(g.muvekkiller.map((m) => ({ id: m.kayitNo, ad: m.ad, digerAdlar: m.digerAdlar, aktif: !inaktif(m.durum) })), ciftBaglantisi(indeksKayitlari), g.reddedilen ?? []);
  const harita = new Map<string, KesinSonuc>();
  const otomatikSatirlar: Record<string, EslesmemisSatirSonucu[]> = {};
  const otoNedeni = new Map<string, KesinSonuc>();
  const turler: EslesmemisSonucu["turler"] = {};
  let toplamSatir = 0;
  for (const tur of ESLESMEMIS_TURLERI) {
    const satirlar: EslesmemisSatirSonucu[] = [];
    for (const r of g.satirlar) {
      if (r.tur !== tur || r.silindi || r.muvekkilNo.trim() !== "") continue;
      const etiket = r.etiket.trim() === "" ? "" : tarafAdi(r.etiket).deger;
      if (tur !== "dosya" && r.dosyaNo && (dosyaMuv.get(r.dosyaNo) ?? "") !== "") continue;
      const kes = etiket === "" ? null : kesinEslesme(etiket, kesin);
      const oto = kes !== null && (kes.yol === "ad" || tur !== "dosya");
      if (kes && oto) harita.set(`${tur}|${r.kayitNo}`, kes);
      if (kes?.yol === "ad") continue;
      const oneri: Oneri | undefined = oto ? undefined : oneriBul(etiket, baglam);
      const dn = donemBul(r.tarih, r.ay ?? "");
      const gorunen = r.tarih || (r.ay ?? "").trim();
      const satir: EslesmemisSatirSonucu = { id: r.kayitNo, tur, kayitNo: r.kayitNo, etiket, ...(gorunen ? { tarih: gorunen } : {}), ...(dn.donem ? { donem: dn.donem } : {}), ...(r.aciklama ? { aciklama: r.aciklama } : {}), tutar: r.tutar, ...(r.avans ? { avans: r.avans } : {}), ...(r.dosyaNo ? { dosya: r.dosyaNo } : {}), ...(oneri ? { oneri } : {}), ...(r.yer ? { yer: r.yer } : {}), ...(r.not ? { not: r.not } : {}) };
      if (kes && oto) {
        (otomatikSatirlar[tur] ??= []).push(satir);
        otoNedeni.set(yaziAnahtari(etiket), kes);
      } else satirlar.push(satir);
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
  const otomatik: EslesmemisSonucu["otomatik"] = {};
  let otomatikSatir = 0;
  for (const tur of ESLESMEMIS_TURLERI) {
    const l = otomatikSatirlar[tur];
    if (!l?.length) continue;
    const grupla = eslesmemisGrupla(l);
    otomatik[tur] = {
      satir: grupla.satir,
      toplam: grupla.toplam,
      gruplar: grupla.gruplar.map((gr) => {
        const k = otoNedeni.get(yaziAnahtari(gr.etiket));
        return { ...gr, muvekkilNo: k?.muvekkilNo ?? "", muvekkilAdi: adlar.get(k?.muvekkilNo ?? "") ?? "", neden: k?.neden ?? "", satirlar: l.filter((s) => yaziAnahtari(s.etiket) === yaziAnahtari(gr.etiket)) };
      }),
    };
    otomatikSatir += grupla.satir;
  }
  return { turler, toplamSatir, otomatik, otomatikSatir, harita };
}
