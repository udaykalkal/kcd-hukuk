import { ayinSonGunu } from "../../cekirdek/donem";
import { ayaGore, maliOzet, muvekkileGore, satirlar, TRY } from "./sorgular";
import type { MaliGirdi, MaliOzet, MaliSatir, MaliSecenek, MasrafGirdi, Para, Secim, TahsilatGirdi } from "./tip";

/**
 * The figures of the Gelir and Masraf dashboards (Phase 5U, U27 and U28), all built on the rows `satirlar` returns, so each
 * figure is the sum of rows a person can open. Amounts are integer kuruş. The comparisons and the bars are in lira (TRY): a row
 * in a foreign currency is on the Özet and in the tables under its own currency and is never added to the lira here.
 * Pure: no sheet, no clock (`secenek.simdi` is today).
 */

const kucuk = (s: string): string => s.trim().toLocaleLowerCase("tr").replace(/ı/g, "i");
const lira = (p: Para): number => p[TRY] ?? 0;

/** Whole percent of the change from `onceki` to `simdi`, halves away from zero; null when there is nothing to compare with. */
export function yuzdeDegisim(simdi: number, onceki: number): number | null {
  if (onceki <= 0) return null;
  const v = ((simdi - onceki) * 100) / onceki;
  return Math.sign(v) * Math.round(Math.abs(v));
}

const yilGeri = (d: string): string => `${Number(d.slice(0, 4)) - 1}${d.slice(4)}`;
export const ayEkle = (ay: string, n: number): string => {
  const t = new Date(Date.UTC(Number(ay.slice(0, 4)), Number(ay.slice(5, 7)) - 1 + n, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
};
const tumu = (s: MaliSecenek): MaliSecenek => {
  const { bas: _bas, bit: _bit, ...geri } = s;
  return geri;
};
const ayAraligi = (s: MaliSecenek, ay: string): MaliSecenek => ({ ...s, bas: `${ay}-01`, bit: ayinSonGunu(ay) });

/**
 * The days the same months of last year cover: a period that has not ended is cut at the end of this month (a year not yet over is
 * not set against a whole year), then moved a year back. None when the period is open on a side ("Tümü").
 */
export function karsilastirmaAraligi(s: MaliSecenek): { bas: string; bit: string } | null {
  if (!s.bas || !s.bit) return null;
  const buAyin = ayinSonGunu(s.simdi.slice(0, 7));
  const bit = s.bit > buAyin ? buAyin : s.bit;
  if (bit < s.bas) return null;
  return { bas: yilGeri(s.bas), bit: yilGeri(bit) };
}

const tl = (s: MaliSecenek, secim: Secim, g: MaliGirdi): MaliSatir[] => satirlar(g, s, secim);
const toplamTL = (l: readonly MaliSatir[]): number => l.reduce((t, r) => t + (r.kod === TRY ? r.tutar : 0), 0);

export interface GelirKartlari {
  /** The period: its lira tahsilat, its row count, and the same months of last year (null for "Tümü"). */
  donem: { tutar: number; adet: number; onceki: number | null; yuzde: number | null };
  /** This calendar month against the month before it, whatever the period. */
  buAy: { ay: string; tutar: number; onceki: number; yuzde: number | null };
  /** The average of the twelve complete months before this one and the best of them; null when none had a payment. */
  ortalama: { tutar: number; enIyi: { ay: string; tutar: number } | null } | null;
  /** The clients that paid in the period (a row with no müvekkil counts by its typed name) and how many of them paid for the first time. */
  odeyen: { adet: number; yeni: number | null };
}

const odeyenAnahtari = (r: MaliSatir): string => (r.muvekkilNo !== "" ? r.muvekkilNo : r.ad.trim() === "" ? "" : `ad:${kucuk(r.ad)}`);

export function gelirKartlari(g: MaliGirdi, s: MaliSecenek): GelirKartlari {
  const ozet = maliOzet(g, s);
  const k = karsilastirmaAraligi(s);
  const onceki = k ? lira(maliOzet(g, { ...s, ...k }).tahsilat.net) : null;
  const tutar = lira(ozet.tahsilat.net);
  const ay = s.simdi.slice(0, 7);
  const oncekiAy = ayEkle(ay, -1);
  const buAy = lira(maliOzet(g, ayAraligi(s, ay)).tahsilat.net);
  const gecenAy = lira(maliOzet(g, ayAraligi(s, oncekiAy)).tahsilat.net);

  const ilk = ayEkle(ay, -12);
  const pencere = ayaGore(g, { ...s, bas: `${ilk}-01`, bit: ayinSonGunu(oncekiAy) }).aylar.filter((a) => a.ay >= ilk && a.ay <= oncekiAy);
  const aylik = pencere.map((a) => ({ ay: a.ay, tutar: lira(a.tahsilat) }));
  const toplam = aylik.reduce((t, a) => t + a.tutar, 0);
  const enIyi = aylik.reduce<{ ay: string; tutar: number } | null>((m, a) => (a.tutar > 0 && (m === null || a.tutar >= m.tutar) ? a : m), null);

  const donemde = tl(s, { hedef: "tahsilat" }, g);
  const anahtarlar = new Set(donemde.map(odeyenAnahtari).filter((a) => a !== ""));
  let yeni: number | null = null;
  if (s.bas) {
    const ilkAy = new Map<string, string>();
    for (const r of tl(tumu(s), { hedef: "tahsilat" }, g)) {
      const a = odeyenAnahtari(r);
      if (a !== "" && r.ay !== "" && (ilkAy.get(a) ?? "9999") > r.ay) ilkAy.set(a, r.ay);
    }
    yeni = [...anahtarlar].filter((a) => (ilkAy.get(a) ?? "") >= s.bas!.slice(0, 7) && ilkAy.has(a)).length;
  }
  return {
    donem: { tutar, adet: ozet.tahsilat.adet, onceki, yuzde: onceki === null ? null : yuzdeDegisim(tutar, onceki) },
    buAy: { ay, tutar: buAy, onceki: gecenAy, yuzde: yuzdeDegisim(buAy, gecenAy) },
    ortalama: toplam > 0 ? { tutar: Math.round(toplam / 12), enIyi } : null,
    odeyen: { adet: anahtarlar.size, yeni },
  };
}

export interface AySutunu {
  /** This year's month `YYYY-AA`. */
  ay: string;
  ayNo: number;
  bu: number;
  onceki: number;
  /** A month that has not begun: no bar, not a zero. */
  gelecek: boolean;
}

/** Twelve months of this year beside the same months of last year, in lira; the filters apply, the period does not. */
export function aylikKarsilastirma(g: MaliGirdi, s: MaliSecenek): { yil: string; oncekiYil: string; aylar: AySutunu[]; enYuksek: AySutunu | null } {
  const yil = s.simdi.slice(0, 4);
  const oncekiYil = String(Number(yil) - 1);
  const r = ayaGore(g, { ...s, bas: `${oncekiYil}-01-01`, bit: `${yil}-12-31` });
  const tut = new Map(r.aylar.map((a) => [a.ay, lira(a.tahsilat)] as const));
  const buAy = s.simdi.slice(0, 7);
  const aylar = Array.from({ length: 12 }, (_, i): AySutunu => {
    const no = String(i + 1).padStart(2, "0");
    return { ay: `${yil}-${no}`, ayNo: i + 1, bu: tut.get(`${yil}-${no}`) ?? 0, onceki: tut.get(`${oncekiYil}-${no}`) ?? 0, gelecek: `${yil}-${no}` > buAy };
  });
  const enYuksek = aylar.reduce<AySutunu | null>((m, a) => (a.bu > 0 && (m === null || a.bu >= m.bu) ? a : m), null);
  return { yil, oncekiYil, aylar, enYuksek };
}

export interface OdeyenSatiri {
  anahtar: string;
  ad: string;
  muvekkilNo: string;
  tutar: number;
  /** Basis points (1/100 of a percent) of the period's lira tahsilat. */
  pay: number;
}

const bp = (n: number, toplam: number): number => (toplam > 0 ? Math.round((n * 10000) / toplam) : 0);

/** The `n` clients that paid most in the period, the rest as one row, and the rows with no müvekkil as another: the three add up to `toplam`. */
export function enCokOdeyenler(g: MaliGirdi, s: MaliSecenek, n: number): { toplam: number; satirlar: OdeyenSatiri[]; diger: { adet: number; tutar: number; pay: number } | null; eslesmemis: { adet: number; tutar: number; pay: number } | null } {
  const r = muvekkileGore(g, s);
  const toplam = lira(r.toplam.tahsilat);
  const hepsi = r.satirlar
    .map((x) => ({ anahtar: x.anahtar, ad: x.ad, muvekkilNo: x.muvekkilNo, tutar: lira(x.tahsilat) }))
    .filter((x) => x.tutar > 0)
    .sort((a, b) => b.tutar - a.tutar || a.ad.localeCompare(b.ad, "tr"));
  const ilk = hepsi.slice(0, Math.max(0, n));
  const kalan = hepsi.slice(Math.max(0, n));
  const dt = kalan.reduce((t, x) => t + x.tutar, 0);
  const et = r.bos ? lira(r.bos.tahsilat) : 0;
  return {
    toplam,
    satirlar: ilk.map((x) => ({ ...x, pay: bp(x.tutar, toplam) })),
    diger: kalan.length > 0 ? { adet: kalan.length, tutar: dt, pay: bp(dt, toplam) } : null,
    eslesmemis: r.bos && et > 0 ? { adet: r.bos.tahsilatAdet, tutar: et, pay: bp(et, toplam) } : null,
  };
}

export interface TahsilatSatiri {
  id: string;
  kayitNo: string;
  tarih: string;
  ay: string;
  ad: string;
  muvekkilNo: string;
  dosyaNo: string;
  tur: string;
  kod: string;
  tutar: number;
  aciklama: string;
  /** The reason the program tied this row to its müvekkil itself; undefined for a row the sheet ties. */
  otomatik?: string;
}

/** The tahsilat rows of the period by month, newest month first (rows with no readable month last), each month with its total per currency. */
export function tahsilatTablosu(g: MaliGirdi, s: MaliSecenek): { aylar: { ay: string; satirlar: TahsilatSatiri[]; toplam: Para }[]; turVar: boolean } {
  const kaynak = new Map<string, TahsilatGirdi>(g.tahsilatlar.map((t) => [t.kayitNo, t] as const));
  const gruplar = new Map<string, TahsilatSatiri[]>();
  for (const r of tl(s, { hedef: "tahsilat" }, g)) {
    const t = kaynak.get(r.kayitNo);
    const satir: TahsilatSatiri = { id: r.id, kayitNo: r.kayitNo, tarih: r.tarih, ay: r.ay, ad: r.ad, muvekkilNo: r.muvekkilNo, dosyaNo: r.dosyaNo, tur: t?.tur?.trim() ?? "", kod: r.kod, tutar: r.tutar, aciklama: r.aciklama, ...(t?.eslesme ? { otomatik: t.eslesme.neden } : {}) };
    gruplar.set(r.ay, [...(gruplar.get(r.ay) ?? []), satir]);
  }
  const aylar = [...gruplar.entries()]
    .sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : b.localeCompare(a)))
    .map(([ay, satirlar]) => {
      const toplam: Para = {};
      for (const x of satirlar) toplam[x.kod] = (toplam[x.kod] ?? 0) + x.tutar;
      return { ay, satirlar, toplam };
    });
  return { aylar, turVar: g.tahsilatlar.some((t) => (t.tur ?? "").trim() !== "") };
}

/** Which extra cards of the Özet say something the net does not. */
export function ozetKartlari(o: MaliOzet): { brut: boolean; kdv: boolean; stopaj: boolean; makbuz: boolean } {
  const var_ = (p: Para): boolean => Object.values(p).some((v) => v > 0);
  const net = o.tahsilat.net;
  const brut = o.tahsilat.brut;
  const fark = Object.keys({ ...net, ...brut }).some((k) => (brut[k] ?? 0) !== (net[k] ?? 0));
  return { brut: fark, kdv: var_(o.tahsilat.kdv), stopaj: var_(o.tahsilat.stopaj), makbuz: o.esmmKesilmemis.adet > 0 && o.esmmKesilmemis.adet < o.tahsilat.adet };
}

export interface KontrolSatiri {
  kod: "makbuz" | "muvekkil" | "taksit";
  adet: number;
  tutar: Para;
}

/** "Kontrol edilecek": a line only when there is something to check and, for the receipts, only when the column is in use (some receipt was issued). */
export function kontrolListesi(g: MaliGirdi, s: MaliSecenek): KontrolSatiri[] {
  const o = maliOzet(g, s);
  const hepsi = maliOzet(g, tumu(s));
  const l: KontrolSatiri[] = [];
  const makbuzKullanimda = hepsi.esmmKesilmemis.adet < hepsi.tahsilat.adet;
  if (makbuzKullanimda && o.esmmKesilmemis.adet > 0) l.push({ kod: "makbuz", adet: o.esmmKesilmemis.adet, tutar: o.esmmKesilmemis.tutar });
  if (o.eslesmemis.adet > 0) l.push({ kod: "muvekkil", adet: o.eslesmemis.adet, tutar: o.eslesmemis.tutar });
  if (o.taksit.vadesiGecen.adet > 0) l.push({ kod: "taksit", adet: o.taksit.vadesiGecen.adet, tutar: o.taksit.vadesiGecen.tutar });
  return l;
}

/** One movement of a client's masraf account: negative = the office paid out (an expense), positive = the client paid in. */
export interface Hareket {
  muv: string;
  ad: string;
  tarih: string;
  delta: number;
}

export interface YasSatiri {
  muv: string;
  ad: string;
  /** What the client owes now (positive). */
  borc: number;
  /** Days since the oldest movement still unpaid; null when it has no date. */
  enEskiGun: number | null;
  /** 0–30, 31–90 and 90+ days. */
  kovalar: [number, number, number];
}

export interface Yas {
  musteriler: YasSatiri[];
  kovalar: [number, number, number];
  toplamBorc: number;
  /** How many clients have a debt whose oldest unpaid movement is older than 90 days. */
  doksandanEski: number;
  /** Every client with a balance, the most in debt first (negative), then the most in advance; zero balances are left out. */
  bakiyeler: { muv: string; ad: string; bakiye: number; enEskiGun: number | null }[];
}

const gunFarki = (a: string, b: string): number => Math.round((Date.UTC(Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1, Number(b.slice(8, 10))) - Date.UTC(Number(a.slice(0, 4)), Number(a.slice(5, 7)) - 1, Number(a.slice(8, 10)))) / 86400000);
const kovaNo = (gun: number): 0 | 1 | 2 => (gun <= 30 ? 0 : gun <= 90 ? 1 : 2);

/**
 * What each client owes, aged FIFO: the movements of a client are walked oldest first; a payment settles the oldest unpaid expense
 * first, an expense is first met from the advance the client holds, and what is left unpaid keeps the date of the expense it came
 * from. A movement with no date is the oldest of all and is aged as 90+. On one day payments come before expenses. The buckets add
 * up to the sum of the clients' negative balances.
 */
export function alacakYasi(hareketler: readonly Hareket[], bugun: string): Yas {
  const kisiler = new Map<string, { ad: string; h: Hareket[] }>();
  for (const x of hareketler) {
    const k = kisiler.get(x.muv) ?? { ad: x.ad, h: [] };
    k.h.push(x);
    kisiler.set(x.muv, k);
  }
  const musteriler: YasSatiri[] = [];
  const bakiyeler: Yas["bakiyeler"] = [];
  for (const [muv, k] of kisiler) {
    const sirali = [...k.h].sort((a, b) => (a.tarih === "" ? (b.tarih === "" ? 0 : -1) : b.tarih === "" ? 1 : a.tarih.localeCompare(b.tarih)) || b.delta - a.delta);
    let avans = 0;
    const kuyruk: { tarih: string; tutar: number }[] = [];
    for (const x of sirali) {
      if (x.delta > 0) {
        let kalan = x.delta;
        while (kalan > 0 && kuyruk.length > 0) {
          const bas = kuyruk[0];
          if (!bas) break;
          const al = Math.min(bas.tutar, kalan);
          bas.tutar -= al;
          kalan -= al;
          if (bas.tutar === 0) kuyruk.shift();
        }
        avans += kalan;
      } else if (x.delta < 0) {
        const harca = Math.min(avans, -x.delta);
        avans -= harca;
        if (-x.delta - harca > 0) kuyruk.push({ tarih: x.tarih, tutar: -x.delta - harca });
      }
    }
    const kovalar: [number, number, number] = [0, 0, 0];
    let enEski: number | null = null;
    for (const p of kuyruk) {
      const gun = p.tarih === "" ? null : gunFarki(p.tarih, bugun);
      kovalar[gun === null ? 2 : kovaNo(gun)] += p.tutar;
    }
    const bas = kuyruk[0];
    if (bas && bas.tarih !== "") enEski = gunFarki(bas.tarih, bugun);
    const borc = kuyruk.reduce((t, p) => t + p.tutar, 0);
    if (borc > 0) {
      musteriler.push({ muv, ad: k.ad, borc, enEskiGun: enEski, kovalar });
      bakiyeler.push({ muv, ad: k.ad, bakiye: -borc, enEskiGun: enEski });
    } else if (avans > 0) bakiyeler.push({ muv, ad: k.ad, bakiye: avans, enEskiGun: null });
  }
  musteriler.sort((a, b) => b.borc - a.borc || a.ad.localeCompare(b.ad, "tr"));
  bakiyeler.sort((a, b) => a.bakiye - b.bakiye || a.ad.localeCompare(b.ad, "tr"));
  const kovalar = musteriler.reduce<[number, number, number]>((t, m) => [t[0] + m.kovalar[0], t[1] + m.kovalar[1], t[2] + m.kovalar[2]], [0, 0, 0]);
  return { musteriler, kovalar, toplamBorc: musteriler.reduce((t, m) => t + m.borc, 0), doksandanEski: musteriler.filter((m) => m.kovalar[2] > 0 && (m.enEskiGun === null || m.enEskiGun > 90)).length, bakiyeler };
}

/** A BELGE DURUMU that says there is no document (the cell holds VAR · YOK, and also YES, NO, yok …). */
const belgesizMi = (d: string): boolean => /^(yok|no|hayir|hayır|belgesiz)\b/.test(kucuk(d));

export interface MasrafKartlari {
  /** Advance the office holds for clients: the sum of the positive balances and how many clients. */
  avans: { tutar: number; musteri: number };
  /** What clients owe: the sum of the negative balances, how many clients, and how many of them for more than 90 days. */
  alinacak: { tutar: number; musteri: number; doksandanEski: number };
  /** Spent this calendar month (the filters apply, the period does not). */
  buAy: { ay: string; tutar: number; adet: number };
  /** Expenses of the period marked as having no document; null while BELGE DURUMU has no value anywhere. */
  belgesiz: { adet: number; tutar: number } | null;
  yas: Yas;
}

/** The movements of the clients' masraf accounts, from the rows behind the "Masraf gideri" and "Tahsil edilen" figures (all time, filters apply). */
export function masrafHareketleri(g: MaliGirdi, s: MaliSecenek): Hareket[] {
  const harita = new Map<string, Hareket>();
  const koy = (r: MaliSatir, isaret: 1 | -1): void => {
    if (r.muvekkilNo === "") return;
    const var_ = harita.get(r.kayitNo);
    if (var_) var_.delta += isaret * r.tutar;
    else harita.set(r.kayitNo, { muv: r.muvekkilNo, ad: r.ad, tarih: r.tarih, delta: isaret * r.tutar });
  };
  for (const r of tl(tumu(s), { hedef: "tahsilEdilen" }, g)) koy(r, 1);
  for (const r of tl(tumu(s), { hedef: "gider" }, g)) koy(r, -1);
  return [...harita.values()].filter((h) => h.delta !== 0);
}

export function masrafKartlari(g: MaliGirdi, s: MaliSecenek): MasrafKartlari {
  const yas = alacakYasi(masrafHareketleri(g, s), s.simdi);
  const pozitif = yas.bakiyeler.filter((b) => b.bakiye > 0);
  const ay = s.simdi.slice(0, 7);
  const buAyi = tl(ayAraligi(s, ay), { hedef: "gider" }, g);
  const kaynak = new Map<string, MasrafGirdi>(g.masraflar.map((m) => [m.kayitNo, m] as const));
  const kolonVar = g.masraflar.some((m) => (m.belgeDurumu ?? "").trim() !== "");
  const belgesiz = kolonVar ? tl(s, { hedef: "gider" }, g).filter((r) => belgesizMi(kaynak.get(r.kayitNo)?.belgeDurumu ?? "")) : [];
  return {
    avans: { tutar: pozitif.reduce((t, b) => t + b.bakiye, 0), musteri: pozitif.length },
    alinacak: { tutar: yas.toplamBorc, musteri: yas.musteriler.length, doksandanEski: yas.doksandanEski },
    buAy: { ay, tutar: toplamTL(buAyi), adet: buAyi.length },
    belgesiz: kolonVar ? { adet: belgesiz.length, tutar: toplamTL(belgesiz) } : null,
    yas,
  };
}

export interface KategoriSatiri {
  kategori: string;
  adet: number;
  gider: number;
}

export const KATEGORISIZ = "Kategorisiz";

/** Expenses of the period by KATEGORİ (case folded; the empty ones last as "Kategorisiz"); null while the column has no value at all. */
export function kategoriyeGore(g: MaliGirdi, s: MaliSecenek): { satirlar: KategoriSatiri[]; toplam: number } | null {
  if (!g.masraflar.some((m) => (m.kategori ?? "").trim() !== "")) return null;
  const kaynak = new Map<string, MasrafGirdi>(g.masraflar.map((m) => [m.kayitNo, m] as const));
  const h = new Map<string, KategoriSatiri>();
  for (const r of tl(s, { hedef: "gider" }, g)) {
    const ad = (kaynak.get(r.kayitNo)?.kategori ?? "").trim() || KATEGORISIZ;
    const a = kucuk(ad);
    const x = h.get(a) ?? { kategori: ad, adet: 0, gider: 0 };
    x.adet += 1;
    x.gider += r.tutar;
    h.set(a, x);
  }
  const satirlar = [...h.values()].sort((a, b) => (a.kategori === KATEGORISIZ ? 1 : b.kategori === KATEGORISIZ ? -1 : b.gider - a.gider || a.kategori.localeCompare(b.kategori, "tr")));
  return { satirlar, toplam: satirlar.reduce((t, x) => t + x.gider, 0) };
}
