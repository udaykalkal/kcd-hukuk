import { kayitAnahtari } from "../../cekirdek/kayit";
import { birlestirildiMi } from "../../sema/durumlar";
import { katla } from "../ortak";
import { esasNo, mahkemeAdi, tarafAdi } from "../yazim";
import { DOSYA_TURLERI, baglantilar, metin, type DosyaDeposu } from "./depo";
import { trKarsilastir } from "../../cekirdek/sirala";

/** Names compared the way the sheets compare them, and also in the one written form, so a row not yet corrected still matches its corrected twin. */
const mahkemeKey = (s: string): string => katla(mahkemeAdi(s).deger);
const esasKey = (s: string): string => katla(esasNo(s).deger);
const adKey = (s: string): string => katla(tarafAdi(s).deger);

/** Two names are the same name: folded alike, or alike once written in the one form. */
export const adAyni = (a: string, b: string): boolean => katla(a) === katla(b) || adKey(a) === adKey(b);

export interface CatismaSonuc {
  sonuc: "temiz" | "uyari";
  eslesmeler: { kayitNo: string; neden: string }[];
}

const adlar = (digerAdlar: string): string[] => digerAdlar.split(/[;\n]/).map((x) => x.trim()).filter(Boolean);

/**
 * The conflict check recorded on a new dosya (K-152): the other side or its lawyer against every client's name and other
 * names, and our client's name against every dosya's other side. Folded comparison (case and Turkish letters ignored).
 */
export function catismaKontrolu(depo: DosyaDeposu, girdi: { m: string; karsi?: string; karsiVekil?: string }): CatismaSonuc {
  const eslesmeler: CatismaSonuc["eslesmeler"] = [];
  const aranan = [girdi.karsi, girdi.karsiVekil].map((x) => katla(x ?? "")).filter(Boolean);
  for (const k of depo.muvekkil.kayitlar) {
    const adaylar = [metin(k, "ad"), ...adlar(metin(k, "digerAdlar"))].map(katla).filter(Boolean);
    if (aranan.some((a) => adaylar.includes(a))) eslesmeler.push({ kayitNo: k.kayitNo, neden: "karşı taraf müvekkil" });
  }
  const bizim = depo.muvekkil.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(girdi.m));
  if (bizim) {
    const isimler = [metin(bizim, "ad"), ...adlar(metin(bizim, "digerAdlar"))].map(katla).filter(Boolean);
    for (const tur of DOSYA_TURLERI) {
      for (const d of depo.dosyalar[tur].kayitlar) {
        if (isimler.includes(katla(metin(d, "karsi")))) eslesmeler.push({ kayitNo: d.kayitNo, neden: "müvekkil bir dosyada karşı taraf" });
      }
    }
  }
  return { sonuc: eslesmeler.length ? "uyari" : "temiz", eslesmeler };
}

/** Another dosya of any kind with the same court and file number (Q-17): its number, or null. An empty esas has no duplicate. */
export function mukerrerDosya(depo: DosyaDeposu, girdi: { mahkeme: string; esas?: string }): string | null {
  const esas = katla(girdi.esas ?? "");
  if (!esas) return null;
  const mahkeme = katla(girdi.mahkeme);
  const mahkemeYazim = mahkemeKey(girdi.mahkeme);
  const esasYazim = esasKey(girdi.esas ?? "");
  for (const tur of DOSYA_TURLERI) {
    for (const d of depo.dosyalar[tur].kayitlar) {
      const m = metin(d, "merci");
      const e = metin(d, "esas");
      if ((katla(m) === mahkeme || mahkemeKey(m) === mahkemeYazim) && (katla(e) === esas || esasKey(e) === esasYazim)) return d.kayitNo;
    }
  }
  return null;
}

/** Look-alike clients for the live "Benzer kayıt" line: same name or other name, or the same phone or e-mail. */
export function benzerMuvekkil(depo: DosyaDeposu, girdi: { ad: string; tel?: string; eposta?: string }): { kayitNo: string; neden: "ad" | "diger_ad" | "iletisim" }[] {
  const cikti: { kayitNo: string; neden: "ad" | "diger_ad" | "iletisim" }[] = [];
  const ad = katla(girdi.ad);
  const adYazim = adKey(girdi.ad);
  const tel = (girdi.tel ?? "").replace(/\D/g, "");
  const posta = (girdi.eposta ?? "").trim().toLowerCase();
  for (const k of depo.muvekkil.kayitlar) {
    if (birlestirildiMi(metin(k, "durum"))) continue;
    if (ad && (katla(metin(k, "ad")) === ad || adKey(metin(k, "ad")) === adYazim)) cikti.push({ kayitNo: k.kayitNo, neden: "ad" });
    else if (ad && adlar(metin(k, "digerAdlar")).some((x) => katla(x) === ad || adKey(x) === adYazim)) cikti.push({ kayitNo: k.kayitNo, neden: "diger_ad" });
    else if ((tel.length >= 7 && metin(k, "telefon").replace(/\D/g, "") === tel) || (posta && metin(k, "eposta").toLowerCase().split(/[,;\s]+/).includes(posta))) cikti.push({ kayitNo: k.kayitNo, neden: "iletisim" });
  }
  return cikti;
}

/** The office's own court names of one kind, by use, for the Yeni dosya suggestions (K-152; no outside source, Y-09). */
export function mahkemeOnerileri(depo: DosyaDeposu, tur: (typeof DOSYA_TURLERI)[number], yazilan: string): string[] {
  const onek = katla(yazilan);
  const say = new Map<string, { ad: string; n: number }>();
  for (const k of depo.dosyalar[tur].kayitlar) {
    const ad = metin(k, "merci");
    if (!ad) continue;
    const a = katla(ad);
    const e = say.get(a);
    if (e) e.n++;
    else say.set(a, { ad, n: 1 });
  }
  return [...say.entries()].filter(([a]) => !onek || a.startsWith(onek)).sort((x, y) => y[1].n - x[1].n || trKarsilastir(x[1].ad, y[1].ad)).map(([, e]) => e.ad);
}

export { baglantilar };
