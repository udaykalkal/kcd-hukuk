import { kayitAnahtari } from "../../cekirdek/kayit";
import type { Kurus } from "../../cekirdek/para";
import type { OkunanKayit } from "../../veri/oku";
import { katla } from "../ortak";
import { metin, type Tablo } from "../dosya/depo";

/** The ledger rows a masraf query reads, with the names of the client list (a stored name is only a fallback). */
export interface MasrafVeri {
  defter: Tablo;
  /** Müvekkil no → name, from the müvekkil list. */
  adlar: ReadonlyMap<string, string>;
}

const silindi = (k: OkunanKayit): boolean => /^silindi$/i.test(metin(k, "durum").trim());
/** Removed, cancelled or refunded: listed in the ledger, never added to a sum (the same words as the Mali queries). */
const sayilmaz = (k: OkunanKayit): boolean => /^(silindi|iptal|iade)/.test(metin(k, "durum").trim().toLocaleLowerCase("tr"));
/** A money cell counts only when it was read as a number: text amounts count nowhere (as SUMIFS). */
const para = (k: OkunanKayit, alan: "gelir" | "gider"): number => {
  const d = k.alanlar[alan]?.deger;
  return typeof d === "number" ? d : 0;
};
const tarihi = (k: OkunanKayit): string => {
  const d = k.alanlar.tarih?.deger;
  return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "";
};
const noOf = (k: OkunanKayit): string => {
  const d = k.alanlar.muvekkilNo?.deger;
  return Array.isArray(d) ? String(d[0] ?? "") : metin(k, "muvekkilNo").trim();
};

export interface DefterSatiri {
  kayitNo: string;
  tarih: string;
  muvekkilNo: string;
  muvekkil: string;
  dosyaNo: string;
  nevi: string;
  aciklama: string;
  gelir: Kurus | null;
  gider: Kurus | null;
  durum: string;
  silindi: boolean;
}

export function masrafDefteri(v: MasrafVeri, p: { ara?: string; muvekkil?: string; dosyasiz?: boolean } = {}): { satirlar: DefterSatiri[]; sayi: number; gelir: Kurus; gider: Kurus } {
  const ara = p.ara ? katla(p.ara) : "";
  const satirlar: DefterSatiri[] = [];
  let gelir = 0;
  let gider = 0;
  for (const k of v.defter.kayitlar) {
    const no = noOf(k);
    const dosya = metin(k, "dosyaNo").trim();
    if (p.muvekkil && kayitAnahtari(no) !== kayitAnahtari(p.muvekkil)) continue;
    if (p.dosyasiz && dosya !== "") continue;
    if (ara && !katla([k.kayitNo, metin(k, "muvekkil"), dosya, metin(k, "aciklama"), metin(k, "nevi")].join(" ")).includes(ara)) continue;
    const s = silindi(k);
    const g = k.alanlar.gelir?.deger;
    const d = k.alanlar.gider?.deger;
    satirlar.push({ kayitNo: k.kayitNo, tarih: tarihi(k), muvekkilNo: no, muvekkil: v.adlar.get(kayitAnahtari(no)) ?? metin(k, "muvekkil"), dosyaNo: dosya, nevi: metin(k, "nevi"), aciklama: metin(k, "aciklama"), gelir: typeof g === "number" ? (g as Kurus) : null, gider: typeof d === "number" ? (d as Kurus) : null, durum: metin(k, "durum"), silindi: s });
    if (!sayilmaz(k)) {
      gelir += para(k, "gelir");
      gider += para(k, "gider");
    }
  }
  return { satirlar, sayi: satirlar.length, gelir: gelir as Kurus, gider: gider as Kurus };
}

export interface BakiyeSatiri {
  muvekkil: string;
  ad: string;
  avans: Kurus;
  gider: Kurus;
  /** Advance minus expense; negative means the client owes the office. */
  bakiye: Kurus;
  satir: number;
  sonHareket: string;
}

export interface BakiyeSonuc {
  satirlar: BakiyeSatiri[];
  /** Rows with a kayıt no and no müvekkil no: they count in the total and in no client. */
  numarasiz: { avans: Kurus; gider: Kurus; satir: number };
  toplam: { avans: Kurus; gider: Kurus; bakiye: Kurus };
}

export function muvekkilBakiyeleri(v: MasrafVeri): BakiyeSonuc {
  const harita = new Map<string, { no: string; avans: number; gider: number; satir: number; son: string }>();
  const numarasiz = { avans: 0, gider: 0, satir: 0 };
  for (const k of v.defter.kayitlar) {
    if (sayilmaz(k)) continue;
    const no = noOf(k);
    if (no === "") {
      numarasiz.avans += para(k, "gelir");
      numarasiz.gider += para(k, "gider");
      numarasiz.satir += 1;
      continue;
    }
    const a = kayitAnahtari(no);
    const h = harita.get(a) ?? { no, avans: 0, gider: 0, satir: 0, son: "" };
    h.avans += para(k, "gelir");
    h.gider += para(k, "gider");
    h.satir += 1;
    const t = tarihi(k);
    if (t > h.son) h.son = t;
    harita.set(a, h);
  }
  const satirlar = [...harita.entries()]
    .sort((x, y) => x[1].no.localeCompare(y[1].no))
    .map(([a, h]) => ({ muvekkil: h.no, ad: v.adlar.get(a) ?? "", avans: h.avans as Kurus, gider: h.gider as Kurus, bakiye: (h.avans - h.gider) as Kurus, satir: h.satir, sonHareket: h.son }));
  const avans = satirlar.reduce((s, x) => s + x.avans, 0) + numarasiz.avans;
  const gider = satirlar.reduce((s, x) => s + x.gider, 0) + numarasiz.gider;
  return { satirlar, numarasiz: { avans: numarasiz.avans as Kurus, gider: numarasiz.gider as Kurus, satir: numarasiz.satir }, toplam: { avans: avans as Kurus, gider: gider as Kurus, bakiye: (avans - gider) as Kurus } };
}

export interface EkstreSatiri {
  kayitNo: string;
  tarih: string;
  dosya: string;
  aciklama: string;
  gider: Kurus;
  avans: Kurus;
  bakiye: Kurus;
}

/** A client's running statement in LEDGER order (Q-21); with `yil` the earlier years collapse into `devir`. */
export function muvekkilEkstresi(v: MasrafVeri, muvekkil: string, p: { yil?: number } = {}): { satirlar: EkstreSatiri[]; devir: Kurus; bakiye: Kurus } {
  let devir = 0;
  let bakiye = 0;
  const satirlar: EkstreSatiri[] = [];
  for (const k of v.defter.kayitlar) {
    if (sayilmaz(k) || kayitAnahtari(noOf(k)) !== kayitAnahtari(muvekkil)) continue;
    const t = tarihi(k);
    const yil = t ? Number(t.slice(0, 4)) : null;
    const avans = para(k, "gelir");
    const gider = para(k, "gider");
    if (p.yil !== undefined && yil !== null && yil < p.yil) {
      devir += avans - gider;
      bakiye = devir;
      continue;
    }
    if (p.yil !== undefined && yil !== null && yil > p.yil) continue;
    bakiye += avans - gider;
    satirlar.push({ kayitNo: k.kayitNo, tarih: t, dosya: metin(k, "dosyaNo").trim(), aciklama: metin(k, "aciklama"), gider: gider as Kurus, avans: avans as Kurus, bakiye: bakiye as Kurus });
  }
  return { satirlar, devir: devir as Kurus, bakiye: bakiye as Kurus };
}

/** Differences between the app's balance and the sheet's own BAKİYE cell (K-107); a client mid-conversion is not compared. */
export function bakiyeKontrol(v: MasrafVeri, tablo: readonly { muvekkil: string; bakiye: number }[], atla: ReadonlySet<string> = new Set()): { muvekkil: string; uygulama: Kurus; tablo: Kurus }[] {
  const app = new Map(muvekkilBakiyeleri(v).satirlar.map((s) => [kayitAnahtari(s.muvekkil), s.bakiye] as const));
  const fark: { muvekkil: string; uygulama: Kurus; tablo: Kurus }[] = [];
  for (const t of tablo) {
    const a = kayitAnahtari(t.muvekkil);
    if (atla.has(a)) continue;
    const u = app.get(a) ?? (0 as Kurus);
    if (u !== t.bakiye) fark.push({ muvekkil: t.muvekkil, uygulama: u, tablo: t.bakiye as Kurus });
  }
  return fark;
}
