import { kayitAnahtari } from "../../cekirdek/kayit";
import { TUR } from "../../sema/tur";
import { birlestirildiMi, pasifMi } from "../../sema/durumlar";
import type { OkunanKayit } from "../../veri/oku";
import { ciftleriBul } from "../aktarim/cift";
import { baglantilar, metin, type DosyaDeposu, type Referans } from "../dosya/depo";
import { trKarsilastir } from "../../cekirdek/sirala";
import { gecerliCozucu } from "./gecerli";

/** The fields of a müvekkil a merge fills or chooses between, with the words the lawyer reads. `alinabilir` false: never taken over a filled value. */
export const BIRLESTIRME_ALANLARI: readonly { alan: string; ad: string; alinabilir: boolean }[] = [
  { alan: "telefon", ad: "Telefon", alinabilir: true },
  { alan: "eposta", ad: "E-posta", alinabilir: true },
  { alan: "adres", ad: "Adres", alinabilir: true },
  { alan: "vergi", ad: "VKN / vergi no", alinabilir: true },
  { alan: "vergiDairesi", ad: "Vergi dairesi", alinabilir: true },
  { alan: "yetkili", ad: "Yetkili", alinabilir: true },
  { alan: "iletisim", ad: "İletişim notu", alinabilir: true },
  { alan: "tur", ad: "Tür", alinabilir: true },
  { alan: "sorumlu", ad: "Sorumlu avukat", alinabilir: true },
  { alan: "drive", ad: "Drive klasörü", alinabilir: false },
  { alan: "ayhKlasoru", ad: "AYH klasörü", alinabilir: false },
];

export interface Sayilar {
  dosya: number;
  durusma: number;
  tahsilat: number;
  masraf: number;
  anlasma: number;
  /** Notes, correspondence and every other row that names the müvekkil. */
  diger: number;
  /** The rows a merge would rewrite for this müvekkil (other müvekkil rows that list it included). */
  satir: number;
}

export interface Taraf {
  no: string;
  ad: string;
  tur: string;
  buro: string;
  durum: string;
  sorumlu: string;
  sayilar: Sayilar;
  /** The last date among its rows, up to today; empty when none. */
  sonHareket: string;
  /** The filled contact and identity fields (`BIRLESTIRME_ALANLARI`), by field. */
  alanlar: Readonly<Record<string, string>>;
}

export interface OlasiCift {
  /** `M-0081|M-0249`, the smaller number first: how a dismissed pair is remembered. */
  anahtar: string;
  a: Taraf;
  b: Taraf;
  nedenler: string[];
}

export const ciftAnahtari = (x: string, y: string): string => {
  const [k, l] = [kayitAnahtari(x), kayitAnahtari(y)].sort();
  return `${k}|${l}`;
};

const DOSYA_SEKMELERI: ReadonlySet<string> = new Set([TUR.dava, TUR.icra, TUR.sorusturma, TUR.arabuluculuk]);
const TARIH_ALANLARI = ["tarih", "sozlesmeTarihi", "acilis"];

function sinif(sekme: string): keyof Omit<Sayilar, "satir" | "durusma"> | null {
  if (DOSYA_SEKMELERI.has(sekme)) return "dosya";
  if (sekme === TUR.tahsilat) return "tahsilat";
  if (sekme === TUR.masraf) return "masraf";
  if (sekme === TUR.anlasma) return "anlasma";
  // another müvekkil's "farklı kişiler" list is rewritten but is not a record of the client
  if (sekme === TUR.muvekkil) return null;
  return "diger";
}

/** The rows that name each müvekkil, counted once for every pair that needs them. */
export function sayacKur(depo: DosyaDeposu, bugun: string): (no: string) => { sayilar: Sayilar; son: string } {
  const satirKayitlari = new Map<string, OkunanKayit>();
  const tablolar = [...Object.values(depo.dosyalar), ...(depo.durusma ? [depo.durusma] : []), ...depo.biten.map((b) => b.tablo), ...Object.values(depo.gelirTablolari), ...(depo.masraf ? (depo.masraf.defterler ?? [depo.masraf]).map((x) => x.defter) : []), ...Object.values(depo.kayitTablolari), ...depo.digerTablolar];
  for (const t of tablolar) if (t) for (const k of t.kayitlar) satirKayitlari.set(`${t.dosya}|${t.sekmeId}|${kayitAnahtari(k.kayitNo)}`, k);
  const tarihi = (k: OkunanKayit | undefined): string => {
    if (!k) return "";
    let en = "";
    for (const a of TARIH_ALANLARI) {
      const d = k.alanlar[a]?.deger;
      if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d) && d.slice(0, 10) <= bugun && d.slice(0, 10) > en) en = d.slice(0, 10);
    }
    return en;
  };
  const durusmaSayisi = new Map<string, { n: number; son: string }>();
  for (const t of [...(depo.durusma ? [depo.durusma] : []), ...depo.biten.map((b) => b.tablo)]) {
    for (const k of t.kayitlar) {
      for (const d of baglantilar(k, "dosya")) {
        const a = kayitAnahtari(d);
        const o = durusmaSayisi.get(a) ?? { n: 0, son: "" };
        o.n++;
        const gun = tarihi(k);
        if (gun > o.son) o.son = gun;
        durusmaSayisi.set(a, o);
      }
    }
  }
  // a row still carrying the number of a merged record (the live masraf ledger is not rewritten) counts under the record it went into
  const coz = gecerliCozucu(depo.muvekkil.kayitlar.map((k) => ({ kayitNo: k.kayitNo, durum: metin(k, "durum"), not: metin(k, "not") })));
  const baglar = new Map<string, Map<string, Referans>>();
  for (const r of depo.referanslar) {
    for (const n of r.numaralar) {
      if (kayitAnahtari(r.kayitNo) === n) continue;
      const anahtar = kayitAnahtari(coz(n));
      const m = baglar.get(anahtar) ?? new Map<string, Referans>();
      m.set(`${r.dosya}|${r.sekmeId}|${kayitAnahtari(r.kayitNo)}`, r);
      baglar.set(anahtar, m);
    }
  }
  return (no) => {
    const s: Sayilar = { dosya: 0, durusma: 0, tahsilat: 0, masraf: 0, anlasma: 0, diger: 0, satir: 0 };
    let son = "";
    const dosyalar = new Set<string>();
    for (const [anahtar, r] of baglar.get(kayitAnahtari(no)) ?? []) {
      s.satir++;
      const c = sinif(r.sekme);
      if (c) s[c]++;
      if (c === "dosya") dosyalar.add(kayitAnahtari(r.kayitNo));
      const g = tarihi(satirKayitlari.get(anahtar));
      if (g > son) son = g;
    }
    for (const d of dosyalar) {
      const o = durusmaSayisi.get(d);
      if (!o) continue;
      s.durusma += o.n;
      if (o.son > son) son = o.son;
    }
    return { sayilar: s, son };
  };
}

function taraf(k: OkunanKayit, sayac: ReturnType<typeof sayacKur>): Taraf {
  const alanlar: Record<string, string> = {};
  for (const { alan } of BIRLESTIRME_ALANLARI) if (metin(k, alan) !== "") alanlar[alan] = metin(k, alan);
  const { sayilar, son } = sayac(k.kayitNo);
  return { no: k.kayitNo, ad: metin(k, "ad"), tur: metin(k, "tur"), buro: metin(k, "buro"), durum: metin(k, "durum"), sorumlu: metin(k, "sorumlu"), sayilar, sonHareket: son, alanlar };
}

/** The reasons, strongest first: the list is ordered by the strongest reason a pair has. */
export const NEDEN = { vkn: "aynı VKN/TCKN", ayniAd: "aynı ad", iceriyor: "ad biri öbürünü içeriyor", iletisim: "aynı telefon/e-posta", etiket: "kayıtlarda yazılan ad ikisine de uyuyor" } as const;
const SIRA: readonly string[] = [NEDEN.vkn, NEDEN.ayniAd, NEDEN.iceriyor, NEDEN.iletisim, NEDEN.etiket];
const guc = (nedenler: readonly string[]): number => Math.min(...nedenler.map((n) => { const i = SIRA.findIndex((x) => n.startsWith(x)); return i < 0 ? SIRA.length : i; }));
const adlar = (s: string): string[] => s.split(/[;\n]/).map((x) => x.trim()).filter(Boolean);
const rakamlar = (s: string): string => s.replace(/\D/g, "");
const telefonlar = (s: string): string[] => s.split(/[;,/\n]/).map(rakamlar).filter((x) => x.length >= 10).map((x) => x.slice(-10));
const postalar = (s: string): string[] => s.toLowerCase().split(/[,;\s]+/).filter((x) => x.includes("@"));
/** A line shared by more clients than this is an office line, not a sign of one client. */
const ORTAK_HAT = 5;

/**
 * The pairs of müvekkil that are probably one client written twice, each with the reasons: the same name (company kind left out), one
 * name inside the other, the same VKN, the same phone or e-mail. Records already merged, pairs marked "farklı kişiler" and pairs the
 * office dismissed (`ayri`, as `ciftAnahtari`) are left out. Nothing is ever merged by this; a lawyer looks at each pair.
 * The name rule is the import's own (`adCiftleri`).
 */
export function olasiCiftler(depo: DosyaDeposu, secenek: { ayri?: ReadonlySet<string>; bugun?: string; etiketler?: readonly { ad: string; sayi: number }[] } = {}): OlasiCift[] {
  const kayitlar = depo.muvekkil.kayitlar.filter((k) => !birlestirildiMi(metin(k, "durum")));
  const bul = new Map(kayitlar.map((k) => [kayitAnahtari(k.kayitNo), k]));
  const nedenler = new Map<string, Set<string>>();
  const ekle = (x: string, y: string, neden: string): void => {
    if (kayitAnahtari(x) === kayitAnahtari(y)) return;
    const a = ciftAnahtari(x, y);
    nedenler.set(a, (nedenler.get(a) ?? new Set()).add(neden));
  };
  // the import report's own function: names, and the typed labels that fit both
  for (const c of ciftleriBul(kayitlar.map((k) => ({ id: k.kayitNo, ad: metin(k, "ad"), digerAdlar: adlar(metin(k, "digerAdlar")) })), secenek.etiketler ?? [])) {
    if (c.adBenzer) ekle(c.a.id, c.b.id, c.adBenzer === "ayni" ? NEDEN.ayniAd : NEDEN.iceriyor);
    if (c.etiketler.length > 0) ekle(c.a.id, c.b.id, `${NEDEN.etiket}: ${c.etiketler.slice(0, 2).map((e) => `“${e.ad}”`).join(", ")}`);
  }
  const kovaYap = (neden: string, anahtarlar: (k: OkunanKayit) => string[]): void => {
    const kova = new Map<string, Set<string>>();
    for (const k of kayitlar) for (const a of anahtarlar(k)) kova.set(a, (kova.get(a) ?? new Set()).add(k.kayitNo));
    for (const uyeler of kova.values()) {
      if (uyeler.size < 2 || uyeler.size > ORTAK_HAT) continue;
      const l = [...uyeler];
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) ekle(l[i] ?? "", l[j] ?? "", neden);
    }
  };
  kovaYap(NEDEN.vkn, (k) => (rakamlar(metin(k, "vergi")).length >= 10 ? [rakamlar(metin(k, "vergi"))] : []));
  kovaYap(NEDEN.iletisim, (k) => [...telefonlar(metin(k, "telefon")).map((t) => `t${t}`), ...postalar(metin(k, "eposta")).map((e) => `e${e}`)]);

  const farkli = new Set<string>();
  for (const k of kayitlar) for (const o of baglantilar(k, "farkliKisiler")) farkli.add(ciftAnahtari(k.kayitNo, o));
  const sayac = sayacKur(depo, secenek.bugun ?? "9999-12-31");
  const cikti: OlasiCift[] = [];
  for (const [anahtar, n] of nedenler) {
    if (farkli.has(anahtar) || secenek.ayri?.has(anahtar)) continue;
    const [x, y] = anahtar.split("|");
    const a = bul.get(x ?? "");
    const b = bul.get(y ?? "");
    if (!a || !b) continue;
    cikti.push({ anahtar, a: taraf(a, sayac), b: taraf(b, sayac), nedenler: [...n].sort((p, q) => guc([p]) - guc([q])) });
  }
  return cikti.sort((p, q) => guc(p.nedenler) - guc(q.nedenler) || q.nedenler.length - p.nedenler.length || p.anahtar.localeCompare(q.anahtar));
}

/** One side by number, with its counts: the pair the lawyer picked by hand (Müvekkil page › "Başka bir kayıtla birleştir"). */
export function muvekkilTarafi(depo: DosyaDeposu, no: string, bugun: string): Taraf | null {
  const k = depo.muvekkil.kayitlar.find((x) => kayitAnahtari(x.kayitNo) === kayitAnahtari(no));
  return k ? taraf(k, sayacKur(depo, bugun)) : null;
}

/** The müvekkil a merge can pick as the second record: not merged, not itself. */
export function birlestirmeAdaylari(depo: DosyaDeposu, haric: string): { no: string; ad: string; pasif: boolean }[] {
  return depo.muvekkil.kayitlar
    .filter((k) => kayitAnahtari(k.kayitNo) !== kayitAnahtari(haric) && !birlestirildiMi(metin(k, "durum")))
    .map((k) => ({ no: k.kayitNo, ad: metin(k, "ad") || k.kayitNo, pasif: pasifMi(metin(k, "durum")) }))
    .sort((a, b) => trKarsilastir(a.ad, b.ad));
}
