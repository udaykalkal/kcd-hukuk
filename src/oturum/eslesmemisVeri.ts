import { gorunenEsas, gorunenTaraf } from "../alan/yazim/sorgular";
import { kayitAnahtari } from "../cekirdek/kayit";
import { eslesmemisKayitlar, type EslesmemisGirdi, type EslesmemisGirdiSatiri, type EslesmemisSonucu } from "../alan/eslesmemis";
import { paraBirimiTipla } from "../alan/aktarim/hucre";
import { eslesmeNotu, type NotTuru } from "../alan/aktarim/not";
import { birlestirildiMi } from "../sema/durumlar";
import { TUR } from "../sema/tur";
import type { OkunanKayit } from "../veri/oku";
import type { Magaza } from "./baglan";
import { muvekkilCozucu } from "./gecerliVeri";
import { trKarsilastir } from "../cekirdek/sirala";

export { redAnahtari } from "../alan/aktarim/kesin";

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
/** The tab of every row (its name and the link that opens it), to say where the sheet's words are. */
const sekmeAdlari = (m: Magaza, rol: string, turler: readonly string[]): Map<OkunanKayit, { ad: string; baglanti: string }> => {
  const d = m.dosyalar[rol];
  return new Map(d?.tablolar.filter((t) => turler.includes(t.sekme.tur) && t.okuma && t.hata === null).flatMap((t) => (t.okuma?.kayitlar ?? []).map((k) => [k, { ad: t.sekme.ad, baglanti: `https://docs.google.com/spreadsheets/d/${d.id}/edit#gid=${t.sekme.sheetId}` }] as const)) ?? []);
};
/** The remark of a row (cell words, for the fold) and where the row is (tab, sheet row, link). */
const notu = (tur: NotTuru, k: OkunanKayit, ad: Map<OkunanKayit, { ad: string; baglanti: string }>): { not?: string; yer?: { sekme: string; satir: number; baglanti: string } } => {
  const s = ad.get(k);
  return { not: eslesmeNotu(tur, k, s?.ad ?? ""), ...(s ? { yer: { sekme: s.ad, satir: k.satir, baglanti: `${s.baglanti}&range=A${k.satir}` } } : {}) };
};
const masrafRolleri = (m: Magaza): string[] => Object.keys(m.dosyalar).filter((r) => r.startsWith("masraf:")).sort();
const DOSYA_TURLERI = [TUR.dava, TUR.icra, TUR.sorusturma, TUR.arabuluculuk];

/**
 * What the list of rows that are not tied to a müvekkil reads, from the tables as this session holds them: the tahsilat, masraf,
 * anlaşma and dosya rows with their typed name and number cells, the müvekkiller, and the parties of the dosyalar. Nothing is kept.
 */
export function eslesmemisGirdisi(m: Magaza): EslesmemisGirdi {
  const satirlar: EslesmemisGirdiSatiri[] = [];
  /** A number of a merged müvekkil is read under the record it went into. */
  const coz = muvekkilCozucu(m);
  const ortak = (k: OkunanKayit) => ({ kayitNo: k.kayitNo, muvekkilNo: coz(bagNolari(k, "muvekkilNo")[0] ?? ""), etiket: ham(k, "muvekkil"), dosyaNo: bagNolari(k, "dosyaNo")[0] ?? "", silindi: /^silindi$/i.test(ham(k, "durum")) });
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
  for (const k of dosyaSatirlari) satirlar.push({ tur: "dosya", ...notu("dosya", k, adD), kayitNo: k.kayitNo, muvekkilNo: coz(bagNolari(k, "muvekkilNo")[0] ?? ""), etiket: ham(k, "muvekkil"), dosyaNo: "", tarih: gun(k, "acilis"), aciklama: ham(k, "konu"), tutar: {}, silindi: false });
  const taraflar = kayitlar(m, "durusma", [TUR.durusma, TUR.biten]).flatMap((k) => {
    const dosya = bagNolari(k, "dosya")[0] ?? "";
    return dosya === "" ? [] : [...bol(ham(k, "davaci")), ...bol(ham(k, "davali"))].map((ad) => ({ dosya, ad }));
  });
  return {
    satirlar,
    // a merged müvekkil is never suggested or tied to: it holds nothing and its name now belongs to the one it went into
    muvekkiller: kayitlar(m, "muvekkil", [TUR.muvekkil]).filter((k) => !birlestirildiMi(ham(k, "durum"))).map((k) => ({ kayitNo: k.kayitNo, ad: ham(k, "ad"), digerAdlar: bol(ham(k, "digerAdlar")), durum: ham(k, "durum") })),
    reddedilen: reddedilenler(m),
    dosyalar: dosyaSatirlari.map((k) => ({ kayitNo: k.kayitNo, muvekkiller: [...new Set(bagNolari(k, "muvekkilNo").map((n) => kayitAnahtari(coz(n))))], karsi: bol(ham(k, "karsi")) })),
    taraflar,
  };
}

/** The setting that keeps the pairs a person said are wrong ("Yanlış — ayır"): typed name and müvekkil, never tied by the program again. */
export const REDDEDILEN_AYARI = "eslesmeReddedilen";

/** The rejected pairs (`redAnahtari`) of the office's settings. */
export function reddedilenler(m: Magaza): string[] {
  const d = m.baglanti?.ayarlar[REDDEDILEN_AYARI];
  return Array.isArray(d) ? d.filter((x): x is string => typeof x === "string") : [];
}

const onbellek = new WeakMap<Magaza, { ayar: unknown; sonuc: EslesmemisSonucu }>();

/**
 * The rows that are not tied to a müvekkil, grouped, and the rows the program ties by itself, from the tables this session holds.
 * Kept per store object: the Mali figures, the badges and the list ask many times and get one answer.
 */
export function eslesmemisListesi(m: Magaza | null): EslesmemisSonucu | null {
  if (!m) return null;
  const ayar = m.baglanti?.ayarlar[REDDEDILEN_AYARI];
  const var_ = onbellek.get(m);
  if (var_ && var_.ayar === ayar) return var_.sonuc;
  const sonuc = eslesmemisKayitlar(eslesmemisGirdisi(m));
  onbellek.set(m, { ayar, sonuc });
  return sonuc;
}

/** The müvekkil a row without a number is read under (exact name, or the program's unambiguous tie), or undefined. One decision for every reader. */
export function otomatikMuvekkil(m: Magaza, tur: "tahsilat" | "masraf" | "anlasma", kayitNo: string): { muvekkilNo: string; eslesme?: { yol: "kesin_oneri"; neden: string } } | undefined {
  const k = eslesmemisListesi(m)?.harita.get(`${tur}|${kayitNo}`);
  if (!k) return undefined;
  return k.yol === "kesin_oneri" ? { muvekkilNo: k.muvekkilNo, eslesme: { yol: "kesin_oneri", neden: k.neden } } : { muvekkilNo: k.muvekkilNo };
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
      dosyalar: dosyalar.filter((d) => bagNolari(d, "muvekkilNo").some((n) => kayitAnahtari(n) === kayitAnahtari(k.kayitNo))).map((d) => ({ no: d.kayitNo, ad: [d.kayitNo, gorunenTaraf(ham(d, "karsi")), gorunenEsas(ham(d, "esas"))].filter(Boolean).join(" · ") })),
    }))
    .sort((a, b) => trKarsilastir(a.ad, b.ad));
}
