import { kayitAnahtari } from "../cekirdek/kayit";
import { eslesmemisKayitlar, type EslesmemisGirdi, type EslesmemisGirdiSatiri, type EslesmemisSonucu } from "../alan/eslesmemis";
import { paraBirimiTipla } from "../alan/aktarim/hucre";
import { eslesmeNotu, type NotTuru } from "../alan/aktarim/not";
import { birlestirildiMi } from "../sema/durumlar";
import { TUR } from "../sema/tur";
import type { OkunanKayit } from "../veri/oku";
import type { Magaza } from "./baglan";

const ham = (k: OkunanKayit, alan: string): string => (k.alanlar[alan]?.ham ?? "").trim();
const kurus = (k: OkunanKayit, alan: string): number | null => {
  const d = k.alanlar[alan]?.deger;
  return typeof d === "number" ? d : null;
};
const gun = (k: OkunanKayit, alan: string): string => {
  const d = k.alanlar[alan]?.deger;
  return typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : "";
};
const bagNolari = (k: OkunanKayit, alan: string): string[] => {
  const d = k.alanlar[alan]?.deger;
  return Array.isArray(d) ? d.map(String) : ham(k, alan) !== "" ? [ham(k, alan)] : [];
};
const bol = (s: string): string[] => s.split(/[;\n]|\s\/\s/).map((x) => x.trim()).filter(Boolean);
const kayitlar = (m: Magaza, rol: string, turler: readonly string[]): OkunanKayit[] => m.dosyalar[rol]?.tablolar.filter((t) => turler.includes(t.sekme.tur) && t.okuma && t.hata === null).flatMap((t) => t.okuma?.kayitlar ?? []) ?? [];
/** The tab's name of every row, to say where the sheet's words are ("Kaynak: <tab> satır <n>"). */
const sekmeAdlari = (m: Magaza, rol: string, turler: readonly string[]): Map<OkunanKayit, string> =>
  new Map(m.dosyalar[rol]?.tablolar.filter((t) => turler.includes(t.sekme.tur) && t.okuma && t.hata === null).flatMap((t) => (t.okuma?.kayitlar ?? []).map((k) => [k, t.sekme.ad] as const)) ?? []);
const notu = (tur: NotTuru, k: OkunanKayit, ad: Map<OkunanKayit, string>): { not?: string } => ({ not: eslesmeNotu(tur, k, ad.get(k) ?? "") });
const masrafRolleri = (m: Magaza): string[] => Object.keys(m.dosyalar).filter((r) => r.startsWith("masraf:")).sort();
const DOSYA_TURLERI = [TUR.dava, TUR.icra, TUR.sorusturma, TUR.arabuluculuk];

/**
 * What the list of rows that are not tied to a müvekkil reads, from the tables as this session holds them: the tahsilat, masraf,
 * anlaşma and dosya rows with their typed name and number cells, the müvekkiller, and the parties of the dosyalar. Nothing is kept.
 */
export function eslesmemisGirdisi(m: Magaza): EslesmemisGirdi {
  const satirlar: EslesmemisGirdiSatiri[] = [];
  const ortak = (k: OkunanKayit) => ({ kayitNo: k.kayitNo, muvekkilNo: bagNolari(k, "muvekkilNo")[0] ?? "", etiket: ham(k, "muvekkil"), dosyaNo: bagNolari(k, "dosyaNo")[0] ?? "", silindi: /^silindi$/i.test(ham(k, "durum")) });
  const adT = sekmeAdlari(m, "gelir", [TUR.tahsilat, TUR.anlasma]);
  for (const k of kayitlar(m, "gelir", [TUR.tahsilat])) {
    const tutar: Record<string, number> = {};
    const net = kurus(k, "net");
    if (net !== null) tutar.TRY = net;
    const doviz = kurus(k, "doviz");
    const birim = paraBirimiTipla(ham(k, "paraBirimi"));
    if (doviz !== null && birim.durum === "deger" && birim.deger !== "TRY") tutar[birim.deger] = doviz;
    satirlar.push({ tur: "tahsilat", ...ortak(k), ...notu("tahsilat", k, adT), ay: ham(k, "ay"), tarih: gun(k, "tarih"), aciklama: ham(k, "aciklama"), tutar });
  }
  for (const k of kayitlar(m, "gelir", [TUR.anlasma])) {
    const t = kurus(k, "tutar");
    const birim = paraBirimiTipla(ham(k, "paraBirimi"));
    satirlar.push({ tur: "anlasma", ...ortak(k), ...notu("anlasma", k, adT), tarih: gun(k, "sozlesmeTarihi"), aciklama: ham(k, "aciklama"), tutar: t === null ? {} : { [birim.durum === "deger" ? birim.deger : "TRY"]: t } });
  }
  for (const rol of masrafRolleri(m)) {
    const adM = sekmeAdlari(m, rol, [TUR.masraf]);
    for (const k of kayitlar(m, rol, [TUR.masraf])) {
      const gider = kurus(k, "gider");
      const gelir = kurus(k, "gelir");
      satirlar.push({ tur: "masraf", ...ortak(k), ...notu("masraf", k, adM), tarih: gun(k, "tarih"), aciklama: ham(k, "aciklama"), tutar: gider === null ? {} : { TRY: gider }, ...(gelir !== null ? { avans: { TRY: gelir } } : {}) });
    }
  }
  const dosyaSatirlari = kayitlar(m, "dosya", DOSYA_TURLERI);
  const adD = sekmeAdlari(m, "dosya", DOSYA_TURLERI);
  for (const k of dosyaSatirlari) satirlar.push({ tur: "dosya", ...notu("dosya", k, adD), kayitNo: k.kayitNo, muvekkilNo: bagNolari(k, "muvekkilNo")[0] ?? "", etiket: ham(k, "muvekkil"), dosyaNo: "", tarih: gun(k, "acilis"), aciklama: ham(k, "konu"), tutar: {}, silindi: false });
  const taraflar = kayitlar(m, "durusma", [TUR.durusma, TUR.biten]).flatMap((k) => {
    const dosya = bagNolari(k, "dosya")[0] ?? "";
    return dosya === "" ? [] : [...bol(ham(k, "davaci")), ...bol(ham(k, "davali"))].map((ad) => ({ dosya, ad }));
  });
  return {
    satirlar,
    // a merged müvekkil is never suggested: it holds nothing and its name now belongs to the one it went into
    muvekkiller: kayitlar(m, "muvekkil", [TUR.muvekkil]).filter((k) => !birlestirildiMi(ham(k, "durum"))).map((k) => ({ kayitNo: k.kayitNo, ad: ham(k, "ad"), digerAdlar: bol(ham(k, "digerAdlar")) })),
    dosyalar: dosyaSatirlari.map((k) => ({ kayitNo: k.kayitNo, muvekkiller: bagNolari(k, "muvekkilNo").map((n) => kayitAnahtari(n)), karsi: bol(ham(k, "karsi")) })),
    taraflar,
  };
}

/** The rows that are not tied to a müvekkil, grouped, from the tables this session holds. */
export function eslesmemisListesi(m: Magaza | null): EslesmemisSonucu | null {
  return m ? eslesmemisKayitlar(eslesmemisGirdisi(m)) : null;
}

export interface BaglamaSecenegi {
  no: string;
  ad: string;
  dosyalar: { no: string; ad: string }[];
}

/** The müvekkiller a row can be tied to, each with its dosyalar (the picker's second choice). */
export function baglamaSecenekleri(m: Magaza | null): BaglamaSecenegi[] {
  if (!m) return [];
  const dosyalar = kayitlar(m, "dosya", DOSYA_TURLERI);
  return kayitlar(m, "muvekkil", [TUR.muvekkil])
    .filter((k) => !/^(pasif|silindi|emekli|birle)/i.test(ham(k, "durum")))
    .map((k) => ({
      no: k.kayitNo,
      ad: ham(k, "ad") || k.kayitNo,
      dosyalar: dosyalar.filter((d) => bagNolari(d, "muvekkilNo").some((n) => kayitAnahtari(n) === kayitAnahtari(k.kayitNo))).map((d) => ({ no: d.kayitNo, ad: [d.kayitNo, ham(d, "karsi"), ham(d, "esas")].filter(Boolean).join(" · ") })),
    }))
    .sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
}
