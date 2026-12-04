import { trKarsilastir } from "../../cekirdek/sirala";
import { kayitAnahtari } from "../../cekirdek/kayit";
import { gorunenTaraf } from "../yazim";
import { ayOku, ayinSonGunu } from "../../cekirdek/donem";
import type { AnlasmaGirdi, AyaSatiri, GrupSatiri, GrupSonucu, MaliGirdi, MaliOzet, MaliSatir, MaliSecenek, MasrafGirdi, Para, Secim, TahsilatGirdi, TaksitOzeti } from "./tip";

/**
 * The Mali queries: one set of rules behind every figure of the Özet, the tables by müvekkil, dosya and month, the Müvekkil
 * page's Mali tab and the rows behind each number. All of them cut the rows the same way (`evren`), so the totals of any view
 * equal the cards of the same period and filters. Pure: no sheet, no clock (`simdi` is passed in), money in integer kuruş.
 *
 * Columns read, by figure (names as in and masraf.md):
 * - tahsilat net / brüt: NET (TL) and BRÜT (TL) of a TRY row; DÖVİZ TUTARI and DÖVİZ BRÜT under the row's PARA BİRİMİ of a foreign
 *   row (the lira column of a foreign row is its lira equivalent and is not added: the money would count twice). A foreign row
 *   without DÖVİZ TUTARI falls back to its NET (TL) in TRY. A blank brüt reads as the net.
 * - tahsilat kdv / stopaj: KDV and STOPAJ, which are lira columns, always under TRY.
 * - masraf gider / tahsilEdilen: GİDER and GELİR of the masraf ledger; yansıtılan: GİDER of the rows whose TAHSİL EDİLECEK does
 *   not say "Hayır / Yok / Büro / Ofis" (the column is empty today, so every expense is reflected); alınacak = yansıtılan − tahsilEdilen.
 * - taksit: TAKSİTLER (VADE, TUTAR, DURUM, TAHSİLAT NO) through its anlaşma (müvekkil, dosya, sorumlu, para birimi).
 * - e-SMM kesilmemiş: e-SMM cell not "Evet / Kesildi / Var" (an empty cell counts as not issued).
 * - tarih: the row's own TARİH (a taksit's VADE); a row without a readable date is `tarihsiz`.
 */

export const TRY = "TRY";
/** The label of the rows with no sorumlu, as the sorumlu filter and table name them. */
export const SORUMLUSUZ = "Sorumlusuz";
export const KATEGORISIZ = "Kategorisiz";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const tarihi = (s: string): string => (ISO.test(s.trim()) ? s.trim() : "");
const kucuk = (s: string): string => s.trim().toLocaleLowerCase("tr").replace(/ı/g, "i");
const sayi = (n: number | null): number => (typeof n === "number" && Number.isFinite(n) ? n : 0);

const GECERSIZ = /^(silindi|iptal|iade)/;
const durumGecersiz = (d: string): boolean => GECERSIZ.test(kucuk(d));
const YANSITILMAZ = /^(hayir|yok|buro|büro|ofis|yansitilmaz|yansıtılmaz)/;
const ODENDI = /^(odendi|ödendi)$/;

/** Whether the e-SMM cell says the receipt was issued. */
export function esmmKesildiMi(ham: string): boolean {
  return /^(evet|kesildi|var|yes|true|1|tamam|✓)/.test(kucuk(ham));
}

const kodu = (b: string): string => {
  const k = b.trim().toLocaleUpperCase("en");
  return k === "" || k === "TL" || k === "₺" ? TRY : k;
};

function temizle(p: Para): Para {
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== 0));
}
function paraEkle(p: Para, kod: string, n: number): void {
  p[kod] = (p[kod] ?? 0) + n;
}
/** Merges two per-currency sums. */
export function paraBirlestir(a: Para, b: Para): Para {
  const s: Para = { ...a };
  for (const [k, v] of Object.entries(b)) paraEkle(s, k, v);
  return temizle(s);
}
/** Two per-currency sums are the same money (a currency at zero is no currency). */
export function paraEsit(a: Para, b: Para): boolean {
  const x = temizle(a);
  const y = temizle(b);
  const k = Object.keys(x);
  return k.length === Object.keys(y).length && k.every((c) => x[c] === y[c]);
}
const topla = <T>(l: readonly T[], kod: (k: T) => string, tutar: (k: T) => number): Para => {
  const p: Para = {};
  for (const k of l) paraEkle(p, kod(k), tutar(k));
  return temizle(p);
};
const toplaSayi = <T>(l: readonly T[], f: (k: T) => number): number => l.reduce((s, k) => s + f(k), 0);
const bosOzet = (): TaksitOzeti => ({ adet: 0, tutar: {} });

interface Kalem {
  muv: string;
  ad: string;
  dosya: string;
  sorumlu: string;
  /** The day, or "" when the row has none. */
  tarih: string;
  /** The month `YYYY-AA`: the day's own month, else the AY cell's; "" when neither can be read. */
  ay: string;
}
interface TK extends Kalem {
  g: TahsilatGirdi;
  kod: string;
  net: number;
  brut: number;
  kdv: number;
  stopaj: number;
  kesildi: boolean;
}
interface MK extends Kalem {
  g: MasrafGirdi;
  gider: number;
  gelir: number;
  yansitilan: number;
}
interface XK extends Kalem {
  anlasma: string;
  no: string;
  kod: string;
  tutar: number;
  vade: string;
}

/** The rows a query counts: valid, inside the filters and the period, plus the rows that are listed and not counted. */
interface Evren {
  th: TK[];
  ms: MK[];
  /** Open instalments (the period does not cut them; the filters do). */
  tk: XK[];
  /** Valid rows without a readable date, whatever the period. */
  tsTh: TK[];
  tsMs: MK[];
  gecersizTh: TK[];
  gecersizMs: MK[];
}

interface Donem {
  bas?: string | undefined;
  bit?: string | undefined;
}
/** A dated row by its day; a row with only a month by its whole month (inside the period when both ends of the month are); a row with neither only in "Tümü". */
const donemde = (k: { tarih: string; ay: string }, d: Donem): boolean => {
  if (k.tarih !== "") return (!d.bas || k.tarih >= d.bas) && (!d.bit || k.tarih <= d.bit);
  if (k.ay !== "") return (!d.bas || `${k.ay}-01` >= d.bas) && (!d.bit || ayinSonGunu(k.ay) <= d.bit);
  return !d.bas && !d.bit;
};
const gunAy = (k: { tarih: string; ay: string }): string => k.tarih || k.ay;

function evren(g: MaliGirdi, s: MaliSecenek, d: Donem): Evren {
  const muvler = new Map(g.muvekkiller.map((m) => [kayitAnahtari(m.no), m] as const));
  const dosyaMuv = new Map(g.dosyalar.map((x) => [kayitAnahtari(x.no), kayitAnahtari(x.muvekkilNo)] as const));
  const anlasmalar = new Map<string, AnlasmaGirdi>(g.anlasmalar.map((a) => [kayitAnahtari(a.kayitNo), a] as const));
  const buroSec = s.buro ?? [];
  const sorSec = s.sorumlu ?? [];
  /** The müvekkil a row belongs to: its own number, else the one of its dosya (the rule of Eşleşmemiş). */
  const muvDe = (no: string, dosya: string): string => {
    const k = no.trim() === "" ? "" : kayitAnahtari(no);
    return k !== "" ? k : dosya.trim() === "" ? "" : (dosyaMuv.get(kayitAnahtari(dosya)) ?? "");
  };
  const sorumluDe = (own: string, muv: string): string => own.trim() || muvler.get(muv)?.sorumlu.trim() || "";
  const buroOk = (muv: string, dosya: string): boolean => {
    if (!s.disi) return true;
    // a dosya belongs to one büro, so it decides before the müvekkil does
    if (dosya.trim() !== "") return !s.disi.dosya.has(kayitAnahtari(dosya));
    return muv !== "" ? !s.disi.muvekkil.has(muv) : s.disi.bagsiz;
  };
  const filtreOk = (muv: string, sorumlu: string, dosya: string): boolean =>
    buroOk(muv, dosya) && (buroSec.length === 0 || (muv !== "" && (muvler.get(muv)?.buro ?? []).some((b) => buroSec.includes(b)))) && (sorSec.length === 0 || sorSec.includes(sorumlu === "" ? SORUMLUSUZ : sorumlu));
  /** A client's name as it is shown (display only: capitals typed in the sheet read as a name); a bare number stays as it is. */
  const adDe = (muv: string, yazilan: string, ham: string): string => {
    const ad = muvler.get(muv)?.ad.trim() || yazilan.trim();
    return ad ? gorunenTaraf(ad) : ham.trim();
  };

  const e: Evren = { th: [], ms: [], tk: [], tsTh: [], tsMs: [], gecersizTh: [], gecersizMs: [] };
  for (const t of g.tahsilatlar) {
    const muv = muvDe(t.muvekkilNo, t.dosyaNo);
    const sorumlu = sorumluDe(t.sorumlu, muv);
    if (!filtreOk(muv, sorumlu, t.dosyaNo)) continue;
    const kod0 = kodu(t.paraBirimi);
    const yabanci = kod0 !== TRY && t.doviz !== null;
    const k: TK = {
      g: t,
      muv,
      ad: adDe(muv, t.muvekkil, t.muvekkilNo),
      dosya: t.dosyaNo.trim(),
      sorumlu,
      tarih: tarihi(t.tarih),
      ay: tarihi(t.tarih) !== "" ? tarihi(t.tarih).slice(0, 7) : (ayOku(t.ay) ?? ""),
      kod: yabanci ? kod0 : TRY,
      net: yabanci ? sayi(t.doviz) : sayi(t.net),
      brut: yabanci ? sayi(t.dovizBrut ?? t.doviz) : sayi(t.brut ?? t.net),
      kdv: sayi(t.kdv),
      stopaj: sayi(t.stopaj),
      kesildi: esmmKesildiMi(t.esmm) || esmmKesildiMi(t.makbuz ?? ""),
    };
    if (durumGecersiz(t.durum)) {
      if (donemde(k, d)) e.gecersizTh.push(k);
      continue;
    }
    if (k.ay === "") e.tsTh.push(k);
    if (donemde(k, d)) e.th.push(k);
  }
  for (const m of g.masraflar) {
    const muv = muvDe(m.muvekkilNo, m.dosyaNo);
    const sorumlu = sorumluDe(m.sorumlu, muv);
    if (!filtreOk(muv, sorumlu, m.dosyaNo)) continue;
    const gider = sayi(m.gider);
    const k: MK = { g: m, muv, ad: adDe(muv, m.muvekkil, m.muvekkilNo), dosya: m.dosyaNo.trim(), sorumlu, tarih: tarihi(m.tarih), ay: tarihi(m.tarih).slice(0, 7), gider, gelir: sayi(m.gelir), yansitilan: YANSITILMAZ.test(kucuk(m.tahsil)) ? 0 : gider };
    if (durumGecersiz(m.durum)) {
      if (donemde(k, d)) e.gecersizMs.push(k);
      continue;
    }
    if (k.ay === "") e.tsMs.push(k);
    if (donemde(k, d)) e.ms.push(k);
  }
  for (const t of g.taksitler) {
    const a = anlasmalar.get(kayitAnahtari(t.anlasma));
    if (a && durumGecersiz(a.durum)) continue;
    if (ODENDI.test(kucuk(t.durum)) || t.tahsilat.trim() !== "" || durumGecersiz(t.durum)) continue;
    const muv = a ? muvDe(a.muvekkilNo, a.dosyaNo) : "";
    const sorumlu = sorumluDe(a?.sorumlu ?? "", muv);
    if (!filtreOk(muv, sorumlu, a?.dosyaNo ?? "")) continue;
    e.tk.push({ muv, ad: adDe(muv, a?.muvekkil ?? "", a?.muvekkilNo ?? ""), dosya: a?.dosyaNo.trim() ?? "", sorumlu, tarih: tarihi(t.vade), ay: tarihi(t.vade).slice(0, 7), vade: tarihi(t.vade), anlasma: t.anlasma, no: t.no, kod: a ? kodu(a.paraBirimi) : TRY, tutar: sayi(t.tutar) });
  }
  return e;
}

const taksitOzeti = (l: readonly XK[]): TaksitOzeti => ({ adet: l.length, tutar: topla(l, (x) => x.kod, (x) => x.tutar) });
const gecen = (x: XK, s: MaliSecenek): boolean => x.vade !== "" && x.vade < s.simdi;
const buAy = (x: XK, s: MaliSecenek): boolean => x.vade >= s.simdi && x.vade.startsWith(s.simdi.slice(0, 7));

/**
 * The kayıt nos of the expense rows inside the period and the filters, the removed, cancelled and refunded ones included (the ledger
 * lists them, only the sums leave them out). A row without a readable day is inside only when the period is open ("Tümü").
 */
export function masrafKayitNolari(g: MaliGirdi, s: MaliSecenek): Set<string> {
  const e = evren(g, s, s);
  return new Set([...e.ms, ...e.gecersizMs].map((k) => kayitAnahtari(k.g.kayitNo)));
}

/** The cards of the Özet: every figure of one period and one set of filters. */
export function maliOzet(g: MaliGirdi, s: MaliSecenek): MaliOzet {
  const e = evren(g, s, s);
  const yok = e.th.filter((t) => t.muv === "");
  const yokMs = e.ms.filter((m) => m.muv === "");
  const yansitilan = toplaSayi(e.ms, (m) => m.yansitilan);
  const tahsilEdilen = toplaSayi(e.ms, (m) => m.gelir);
  return {
    tahsilat: {
      net: topla(e.th, (t) => t.kod, (t) => t.net),
      brut: topla(e.th, (t) => t.kod, (t) => t.brut),
      kdv: topla(e.th, () => TRY, (t) => t.kdv),
      stopaj: topla(e.th, () => TRY, (t) => t.stopaj),
      adet: e.th.length,
    },
    masraf: { gider: toplaSayi(e.ms, (m) => m.gider), yansitilan, tahsilEdilen, alinacak: yansitilan - tahsilEdilen, adet: e.ms.length },
    taksit: { vadesiGecen: taksitOzeti(e.tk.filter((x) => gecen(x, s))), buAy: taksitOzeti(e.tk.filter((x) => buAy(x, s))), acik: taksitOzeti(e.tk) },
    esmmKesilen: e.th.filter((t) => t.kesildi).length,
    esmmKesilmemis: { adet: e.th.filter((t) => !t.kesildi).length, tutar: topla(e.th.filter((t) => !t.kesildi), (t) => t.kod, (t) => t.net) },
    eslesmemis: { adet: yok.length, tutar: topla(yok, (t) => t.kod, (t) => t.net), masrafAdet: yokMs.length, masrafGider: toplaSayi(yokMs, (m) => m.gider) },
    tarihsiz: { tahsilatAdet: e.tsTh.length, tahsilat: topla(e.tsTh, (t) => t.kod, (t) => t.net), masrafAdet: e.tsMs.filter((m) => m.gider !== 0 || m.gelir !== 0).length, masrafGider: toplaSayi(e.tsMs, (m) => m.gider) },
    sayilmayan: e.gecersizTh.length + e.gecersizMs.length,
  };
}

export type GrupTuru = "muvekkil" | "dosya" | "sorumlu";

function bosSatir(anahtar: string, ad: string): GrupSatiri {
  return { anahtar, ad, altAd: "", muvekkilNo: "", tahsilat: {}, tahsilatAdet: 0, masraf: 0, yansitilan: 0, tahsilEdilenMasraf: 0, bakiye: 0, acikTaksit: bosOzet(), sonIslem: "", acikDosya: 0, buro: [], sorumlu: "" };
}

/**
 * One row per müvekkil, dosya or sorumlu that has a counted row (or an open instalment), the group of rows with no key apart,
 * and the totals row, which is the sum of the rows and so equals `maliOzet` of the same period and filters.
 */
export function grupla(g: MaliGirdi, s: MaliSecenek, tur: GrupTuru): GrupSonucu {
  const e = evren(g, s, s);
  const tum = evren(g, s, {});
  const muvler = new Map(g.muvekkiller.map((m) => [kayitAnahtari(m.no), m] as const));
  const anahtarOf = (k: Kalem): string => (tur === "muvekkil" ? k.muv : tur === "dosya" ? (k.dosya === "" ? "" : kayitAnahtari(k.dosya)) : k.sorumlu);
  const gruplar = new Map<string, { th: TK[]; ms: MK[]; tk: XK[]; kalemler: Kalem[] }>();
  const al = (k: Kalem) => {
    const a = anahtarOf(k);
    let x = gruplar.get(a);
    if (!x) gruplar.set(a, (x = { th: [], ms: [], tk: [], kalemler: [] }));
    x.kalemler.push(k);
    return x;
  };
  for (const t of e.th) al(t).th.push(t);
  for (const m of e.ms) al(m).ms.push(m);
  for (const x of e.tk) al(x).tk.push(x);
  const son = new Map<string, string>();
  for (const k of [...tum.th, ...tum.ms]) {
    const a = anahtarOf(k);
    if (gunAy(k) > (son.get(a) ?? "")) son.set(a, gunAy(k));
  }
  const satirKur = (anahtar: string, x: { th: TK[]; ms: MK[]; tk: XK[]; kalemler: Kalem[] }): GrupSatiri => {
    const ilk = x.kalemler.find((k) => k.ad !== "") ?? x.kalemler[0];
    const m = tur === "muvekkil" ? muvler.get(anahtar) : undefined;
    const harf = anahtar === "" ? (tur === "muvekkil" ? "Eşleşmemiş" : tur === "dosya" ? "Dosyasız" : SORUMLUSUZ) : tur === "dosya" ? (x.kalemler[0]?.dosya ?? anahtar) : tur === "sorumlu" ? anahtar : (m?.ad.trim() ? gorunenTaraf(m.ad.trim()) : ilk?.ad || anahtar);
    const gider = toplaSayi(x.ms, (k) => k.gider);
    const avans = toplaSayi(x.ms, (k) => k.gelir);
    const muvNo = tur === "muvekkil" ? (m?.no ?? anahtar) : (x.kalemler.find((k) => k.muv !== "")?.muv ?? "");
    return {
      anahtar,
      ad: harf,
      altAd: tur === "dosya" ? (gorunenTaraf(muvler.get(muvNo)?.ad.trim() ?? "") || (ilk?.ad ?? "")) : "",
      muvekkilNo: muvNo,
      tahsilat: topla(x.th, (k) => k.kod, (k) => k.net),
      tahsilatAdet: x.th.length,
      masraf: gider,
      yansitilan: toplaSayi(x.ms, (k) => k.yansitilan),
      tahsilEdilenMasraf: avans,
      bakiye: avans - gider,
      acikTaksit: taksitOzeti(x.tk),
      sonIslem: son.get(anahtar) ?? "",
      acikDosya: tur === "muvekkil" && anahtar !== "" ? g.dosyalar.filter((d) => !d.kapali && kayitAnahtari(d.muvekkilNo) === anahtar).length : 0,
      buro: m?.buro ?? [],
      sorumlu: tur === "muvekkil" ? (m?.sorumlu.trim() ?? "") : tur === "sorumlu" ? harf : "",
    };
  };
  const hepsi = [...gruplar.entries()].map(([a, x]) => satirKur(a, x));
  const bos = hepsi.find((r) => r.anahtar === "") ?? null;
  const satirlar = hepsi.filter((r) => r.anahtar !== "").sort((a, b) => trKarsilastir(a.ad, b.ad));
  const toplam = [...satirlar, ...(bos ? [bos] : [])].reduce<GrupSatiri>(
    (t, r) => ({
      ...t,
      tahsilat: paraBirlestir(t.tahsilat, r.tahsilat),
      tahsilatAdet: t.tahsilatAdet + r.tahsilatAdet,
      masraf: t.masraf + r.masraf,
      yansitilan: t.yansitilan + r.yansitilan,
      tahsilEdilenMasraf: t.tahsilEdilenMasraf + r.tahsilEdilenMasraf,
      bakiye: t.bakiye + r.bakiye,
      acikTaksit: { adet: t.acikTaksit.adet + r.acikTaksit.adet, tutar: paraBirlestir(t.acikTaksit.tutar, r.acikTaksit.tutar) },
      sonIslem: r.sonIslem > t.sonIslem ? r.sonIslem : t.sonIslem,
      acikDosya: t.acikDosya + r.acikDosya,
    }),
    bosSatir("", "Toplam"),
  );
  return { satirlar, bos, toplam };
}

export const muvekkileGore = (g: MaliGirdi, s: MaliSecenek): GrupSonucu => grupla(g, s, "muvekkil");
export const dosyayaGore = (g: MaliGirdi, s: MaliSecenek): GrupSonucu => grupla(g, s, "dosya");
export const sorumluyaGore = (g: MaliGirdi, s: MaliSecenek): GrupSonucu => grupla(g, s, "sorumlu");

export interface KategoriSatiri {
  kategori: string;
  adet: number;
  gider: number;
}

/**
 * Masraf by KATEGORİ (folded so "Harç" and "harç " are one); rows with no GİDER are not an expense. The free NEVİ text is not a
 * category (it holds court names and esas numbers): while no row has a KATEGORİ the answer is empty and the chart is not drawn.
 */
export function kategoriyeGore(g: MaliGirdi, s: MaliSecenek): { satirlar: KategoriSatiri[]; toplam: number } {
  const e = evren(g, s, s);
  if (!e.ms.some((m) => (m.g.kategori ?? "").trim() !== "")) return { satirlar: [], toplam: 0 };
  const h = new Map<string, KategoriSatiri>();
  for (const m of e.ms) {
    if (m.gider === 0) continue;
    const kat = (m.g.kategori ?? "").trim();
    const ad = kat === "" ? KATEGORISIZ : kat;
    const a = kucuk(ad);
    const x = h.get(a) ?? { kategori: ad, adet: 0, gider: 0 };
    x.adet += 1;
    x.gider += m.gider;
    h.set(a, x);
  }
  const satirlar = [...h.values()].sort((a, b) => b.gider - a.gider || trKarsilastir(a.kategori, b.kategori));
  return { satirlar, toplam: toplaSayi(satirlar, (x) => x.gider) };
}

const yilGeri = (d: string): string => `${Number(d.slice(0, 4)) - 1}${d.slice(4)}`;
const ayEkle = (ay: string, n: number): string => {
  const t = new Date(Date.UTC(Number(ay.slice(0, 4)), Number(ay.slice(5, 7)) - 1 + n, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
};
/** The longest run of months `ayaGore` returns (the newest ones). */
export const EN_FAZLA_AY = 120;

/**
 * Tahsilat and masraf gider for each month of the period, and the same days one year earlier. Without a period the months run
 * from the first dated row to the later of the last dated row and today. Undated rows are apart in `tarihsiz`.
 */
export function ayaGore(g: MaliGirdi, s: MaliSecenek): { aylar: AyaSatiri[]; tarihsiz: { tahsilat: Para; masraf: number } } {
  const e = evren(g, s, s);
  const tum = evren(g, s, {});
  const tarihler = [...tum.th, ...tum.ms].map((k) => gunAy(k)).filter((t) => t !== "").sort();
  const ilk = s.bas ? s.bas.slice(0, 7) : tarihler[0]?.slice(0, 7);
  const sonVeri = tarihler[tarihler.length - 1]?.slice(0, 7);
  const son = s.bit ? s.bit.slice(0, 7) : sonVeri === undefined ? undefined : sonVeri > s.simdi.slice(0, 7) ? sonVeri : s.simdi.slice(0, 7);
  const tarihsiz = { tahsilat: topla(e.tsTh, (t) => t.kod, (t) => t.net), masraf: toplaSayi(e.tsMs, (m) => m.gider) };
  if (!ilk || !son || ilk > son) return { aylar: [], tarihsiz };
  let ayList: string[] = [];
  for (let a = ilk; a <= son && ayList.length < 600; a = ayEkle(a, 1)) ayList.push(a);
  ayList = ayList.slice(-EN_FAZLA_AY);
  const bas = s.bas ?? `${ilk}-01`;
  const bit = s.bit ?? `${son}-31`;
  const once = evren(g, s, { bas: yilGeri(bas), bit: yilGeri(bit) });
  const kovala = (ev: Evren, ay: string) => ({ th: ev.th.filter((t) => t.ay === ay), ms: ev.ms.filter((m) => m.ay === ay) });
  const aylar = ayList.map((ay) => {
    const a = kovala(e, ay);
    const o = kovala(once, yilGeri(`${ay}-01`).slice(0, 7));
    return { ay, tahsilat: topla(a.th, (t) => t.kod, (t) => t.net), masraf: toplaSayi(a.ms, (m) => m.gider), onceki: { tahsilat: topla(o.th, (t) => t.kod, (t) => t.net), masraf: toplaSayi(o.ms, (m) => m.gider) } };
  });
  return { aylar, tarihsiz };
}

const sorumluAdi = (k: Kalem): string => (k.sorumlu === "" ? SORUMLUSUZ : k.sorumlu);

/** The NEVİ text of a masraf row as a description: the English words the old ledger holds ("Expense") say nothing and read as nothing. */
export const neviMetni = (nevi: string): string => (/^(expense|income|advance|payment|fee|cost|other)s?$/i.test(nevi.trim()) ? "" : nevi.trim());

/** A BELGE DURUMU that says there is no document (the cell holds VAR · YOK, and also YES, NO, yok …). */
export const belgesizMi = (d: string): boolean => /^(yok|no|hayir|hayır|belgesiz)\b/.test(kucuk(d));

/** The rows behind a figure, newest first, optionally narrowed by müvekkil, dosya, month, nevi or sorumlu. Their amounts add up to the figure. */
export function satirlar(g: MaliGirdi, s: MaliSecenek, secim: Secim): MaliSatir[] {
  const e = evren(g, s, s);
  const tahsilat = (l: readonly TK[], sec: "net" | "brut" | "kdv" | "stopaj", sayilmaz = false): MaliSatir[] =>
    l.filter((t) => sec === "net" || sec === "brut" || t[sec] !== 0).map((t, i) => ({ id: `T${i}:${t.g.kayitNo}`, tur: "Tahsilat" as const, kayitNo: t.g.kayitNo, tarih: t.tarih, ay: t.ay, muvekkilNo: t.muv, ad: t.ad, dosyaNo: t.dosya, aciklama: t.g.aciklama, kod: sec === "kdv" || sec === "stopaj" ? TRY : t.kod, tutar: t[sec], sayilmaz }));
  const masraf = (l: readonly MK[], alan: "gider" | "yansitilan" | "gelir", sayilmaz = false): MaliSatir[] =>
    l.filter((m) => m[alan] !== 0).map((m, i) => ({ id: `M${i}:${m.g.kayitNo}`, tur: (alan === "gelir" ? "Avans" : "Masraf") as "Avans" | "Masraf", kayitNo: m.g.kayitNo, tarih: m.tarih, ay: m.ay, muvekkilNo: m.muv, ad: m.ad, dosyaNo: m.dosya, aciklama: [neviMetni(m.g.nevi), m.g.aciklama].filter((x) => x.trim() !== "").join(" · "), kod: TRY, tutar: m[alan], sayilmaz }));
  const taksit = (l: readonly XK[]): MaliSatir[] => l.map((x, i) => ({ id: `X${i}:${x.anlasma}/${x.no}`, tur: "Taksit" as const, kayitNo: `${x.anlasma}/${x.no}`, tarih: x.vade, ay: x.ay, muvekkilNo: x.muv, ad: x.ad, dosyaNo: x.dosya, aciklama: "", kod: x.kod, tutar: x.tutar, sayilmaz: false }));
  let l: MaliSatir[];
  switch (secim.hedef) {
    case "tahsilat": l = tahsilat(e.th, "net"); break;
    case "brut": l = tahsilat(e.th, "brut"); break;
    case "kdv": l = tahsilat(e.th, "kdv"); break;
    case "stopaj": l = tahsilat(e.th, "stopaj"); break;
    case "gider": l = masraf(e.ms, "gider"); break;
    case "yansitilan": l = masraf(e.ms, "yansitilan"); break;
    case "tahsilEdilen": l = masraf(e.ms, "gelir"); break;
    case "taksitGecen": l = taksit(e.tk.filter((x) => gecen(x, s))); break;
    case "taksitBuAy": l = taksit(e.tk.filter((x) => buAy(x, s))); break;
    case "taksitAcik": l = taksit(e.tk); break;
    case "esmmKesilmemis": l = tahsilat(e.th.filter((t) => !t.kesildi), "net"); break;
    case "eslesmemis": l = [...tahsilat(e.th.filter((t) => t.muv === ""), "net"), ...masraf(e.ms.filter((m) => m.muv === ""), "gider")]; break;
    // advances too: the window lists what the warning counts
    case "tarihsiz": l = [...tahsilat(e.tsTh, "net"), ...masraf(e.tsMs, "gider"), ...masraf(e.tsMs.filter((m) => m.gider === 0), "gelir")]; break;
    default: l = [...tahsilat(e.gecersizTh, "net", true), ...masraf(e.gecersizMs, "gider", true)];
  }
  // the cuts read the kalem a row came from, so the row is looked up by its id's source list
  const kaynak = new Map<string, Kalem>();
  for (const k of [...e.th, ...e.tsTh, ...e.gecersizTh]) kaynak.set(`${k.g.kayitNo}`, k);
  for (const k of [...e.ms, ...e.tsMs, ...e.gecersizMs]) kaynak.set(`${k.g.kayitNo}`, k);
  const kalemi = (r: MaliSatir): Kalem | undefined => (r.tur === "Taksit" ? e.tk.find((x) => `${x.anlasma}/${x.no}` === r.kayitNo) : kaynak.get(r.kayitNo));
  const dosyaA = secim.dosya === undefined ? undefined : secim.dosya === "" ? "" : kayitAnahtari(secim.dosya);
  const kategoriA = secim.kategori === undefined ? undefined : kucuk(secim.kategori);
  const kategoriDisi = secim.kategoriDisinda === undefined ? undefined : new Set(secim.kategoriDisinda.map(kucuk));
  const muvA = secim.muvekkil === undefined ? undefined : secim.muvekkil === "" ? "" : kayitAnahtari(secim.muvekkil);
  const sonuc = l.filter((r) => {
    if (muvA !== undefined && (kalemi(r)?.muv ?? "") !== muvA) return false;
    if (dosyaA !== undefined && (r.dosyaNo === "" ? "" : kayitAnahtari(r.dosyaNo)) !== dosyaA) return false;
    if (secim.ay !== undefined && r.ay !== secim.ay) return false;
    if (secim.sorumlu !== undefined) {
      const k = kalemi(r);
      if (!k || sorumluAdi(k) !== secim.sorumlu) return false;
    }
    if (secim.belgesiz) {
      if (r.tur === "Taksit") return false;
      if (!belgesizMi((kaynak.get(r.kayitNo) as MK | undefined)?.g.belgeDurumu ?? "")) return false;
    }
    if (kategoriDisi !== undefined || kategoriA !== undefined) {
      if (r.tur === "Taksit") return false;
      const m = kaynak.get(r.kayitNo) as MK | undefined;
      const n = kucuk(m?.g.kategori ?? "") === "" ? kucuk(KATEGORISIZ) : kucuk(m?.g.kategori ?? "");
      if (kategoriDisi?.has(n)) return false;
      if (kategoriA !== undefined && n !== kategoriA) return false;
    }
    return true;
  });
  return sonuc.sort((a, b) => (b.tarih || b.ay).localeCompare(a.tarih || a.ay) || a.kayitNo.localeCompare(b.kayitNo));
}

/** The rows behind one bar pair of the Özet chart: the month's tahsilat and masraf together, newest first. The page's period does not narrow them (the chart shows the whole year), its filters do. */
export function ayHareketleri(g: MaliGirdi, s: MaliSecenek, ay: string): MaliSatir[] {
  const donem = { ...s, bas: `${ay}-01`, bit: `${ay}-31` };
  return [...satirlar(g, donem, { hedef: "tahsilat", ay }), ...satirlar(g, donem, { hedef: "gider", ay })].sort((a, b) => (b.tarih || b.ay).localeCompare(a.tarih || a.ay) || a.kayitNo.localeCompare(b.kayitNo));
}
