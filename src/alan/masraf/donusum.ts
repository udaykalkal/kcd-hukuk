import type { Deger } from "../../cekirdek/kayit";
import { kurusOku } from "../../cekirdek/para";
import { tarihOku } from "../../cekirdek/tarih";
import { baslikNorm } from "../../cekirdek/metin";
import { reddet, type KomutSonuc } from "../ortak";
import type { Kurus } from "../../cekirdek/para";

/** How the caller classified a tab from the connection file (docs/spec/masraf.md §5.1). */
export type SekmeSinifi = "muvekkil" | "grup" | "bagli_degil" | "silinenler" | "defter" | "yardimci" | "bilinmeyen";

export interface EskiSekme {
  ad: string;
  sinif: SekmeSinifi;
  /** The client of a one-client tab (bound by sheet id and MÜVEKKİL NO). */
  muvekkilNo?: string;
  /** The cells as read, from sheet row 1. Headings are in row 4, lines from row 5 (columns A–O). */
  grid: readonly (readonly Deger[])[];
}

export type SatirNedeni = "baslik_tekrari" | "ara_toplam" | "tarih_degil" | "tarih_yok" | "tutar_metin" | "iki_tutar" | "tutar_yok" | "muvekkil_no_yok" | "muvekkil_bilinmiyor" | "bakiye_elle";

export interface AnalizSatiri {
  satir: number;
  tur: "satir" | "bos" | "anlasilmayan";
  nedenler: SatirNedeni[];
  gelir: number;
  gider: number;
  muvekkilNo: string;
}

export interface Toplam {
  gelir: number;
  gider: number;
  bakiye: number;
}

export type SekmeDurumu = "uygulanacak" | "uygulanmis" | "tasinmaz" | "bagli_degil";

export interface SekmeAnalizi {
  ad: string;
  durum: SekmeDurumu;
  neden?: string;
  satirlar: AnalizSatiri[];
  eski: Toplam;
  yeni: Toplam;
  fark: boolean;
  tabloDisi: { a1: string; tur: "sutun_disi" }[];
}

const BASLIK_SATIRI = 4;
const ILK_VERI = 5;
const SON_SUTUN = 15; // O

const hamMetin = (v: Deger | undefined): string => (v === null || v === undefined ? "" : String(v)).trim();

function para(v: Deger | undefined): { durum: "yok" } | { durum: "sayi"; k: number } | { durum: "metin" } {
  if (v === null || v === undefined || hamMetin(v) === "") return { durum: "yok" };
  if (typeof v === "number") {
    const k = Math.round(v * 100);
    return Math.abs(v * 100 - k) < 1e-6 ? { durum: "sayi", k } : { durum: "metin" };
  }
  if (/\p{L}/u.test(String(v))) return { durum: "metin" };
  const o = kurusOku(String(v).trim());
  return o.ok ? { durum: "sayi", k: o.deger } : { durum: "metin" };
}

const sutunHarfi = (i: number): string => String.fromCharCode(65 + i);

/**
 * One old per-client tab, read and compared in kuruş (docs/spec/masraf.md §5.1). Every line with content moves; none is
 * dropped. A line that is not understood moves with its reasons and DURUM İncelenecek. A tab whose old totals and the
 * totals of the lines that would move differ by one kuruş is `tasinmaz` (K-110). Pure: nothing is written.
 */
export function sekmeAnalizi(s: EskiSekme, bilinenMuvekkiller: ReadonlySet<string>, defterdekiKaynaklar: ReadonlySet<string>): SekmeAnalizi {
  const bos = { gelir: 0, gider: 0, bakiye: 0 };
  const kok = { ad: s.ad, satirlar: [] as AnalizSatiri[], eski: { ...bos }, yeni: { ...bos }, fark: false, tabloDisi: [] as SekmeAnalizi["tabloDisi"] };
  if (s.sinif !== "muvekkil" && s.sinif !== "grup") return { ...kok, durum: s.sinif === "bagli_degil" ? "bagli_degil" : "tasinmaz", neden: s.sinif };
  if (defterdekiKaynaklar.has(s.ad)) return { ...kok, durum: "uygulanmis" };
  const baslik = (s.grid[BASLIK_SATIRI - 1] ?? []).map((h) => baslikNorm(hamMetin(h)));
  const sut = (ad: string): number => baslik.indexOf(baslikNorm(ad));
  const c = { tarih: sut("TARİH"), nevi: sut("NEVİ"), gelir: sut("GELİR"), gider: sut("GİDER"), bakiye: sut("BAKİYE"), no: sut("MÜVEKKİL NO") }; // katman: baslik-degil
  // anything beyond column O in the first rows is listed, never left behind silently
  for (let r = 0; r < Math.min(s.grid.length, BASLIK_SATIRI); r++) {
    const satir = s.grid[r] ?? [];
    for (let i = SON_SUTUN; i < satir.length; i++) if (hamMetin(satir[i]) !== "") kok.tabloDisi.push({ a1: `${sutunHarfi(i)}${r + 1}`, tur: "sutun_disi" });
  }
  let kosan = 0;
  let sonBakiye = 0;
  let bakiyeElle = false;
  for (let r = ILK_VERI - 1; r < s.grid.length; r++) {
    const h = s.grid[r] ?? [];
    const dolu = h.slice(0, SON_SUTUN).some((v, i) => i !== c.bakiye && hamMetin(v) !== "");
    const bakiyeHucre = c.bakiye >= 0 ? h[c.bakiye] : undefined;
    if (!dolu) continue;
    const nedenler: SatirNedeni[] = [];
    const ilkMetin = h.map(hamMetin).join(" ").toLocaleLowerCase("tr");
    let g = 0;
    let d = 0;
    if (c.tarih >= 0 && baslikNorm(hamMetin(h[c.tarih])) === baslik[c.tarih]) nedenler.push("baslik_tekrari");
    else if (/ara\s*toplam|^toplam\b/.test(ilkMetin)) nedenler.push("ara_toplam");
    else {
      const t = hamMetin(h[c.tarih]);
      if (t === "") nedenler.push("tarih_yok");
      else if (typeof h[c.tarih] !== "number" && !tarihOku(t).ok) nedenler.push("tarih_degil");
      const pg = para(h[c.gelir]);
      const pd = para(h[c.gider]);
      if (pg.durum === "metin" || pd.durum === "metin") nedenler.push("tutar_metin");
      else if (pg.durum === "sayi" && pd.durum === "sayi") nedenler.push("iki_tutar");
      else if (pg.durum === "yok" && pd.durum === "yok") nedenler.push("tutar_yok");
      if (pg.durum === "sayi") g = pg.k;
      if (pd.durum === "sayi") d = pd.k;
    }
    const no = c.no >= 0 && hamMetin(h[c.no]) !== "" ? hamMetin(h[c.no]) : (s.muvekkilNo ?? "");
    if (s.sinif === "grup" && no === "") nedenler.push("muvekkil_no_yok");
    else if (no !== "" && !bilinenMuvekkiller.has(no.toUpperCase())) nedenler.push("muvekkil_bilinmiyor");
    kosan += g - d;
    const b = para(bakiyeHucre);
    if (b.durum === "sayi") {
      sonBakiye = b.k;
      if (b.k !== kosan) {
        nedenler.push("bakiye_elle");
        bakiyeElle = true;
      }
    }
    kok.satirlar.push({ satir: r + 1, tur: nedenler.length ? "anlasilmayan" : "satir", nedenler, gelir: g, gider: d, muvekkilNo: no });
    kok.eski.gelir += g;
    kok.eski.gider += d;
    kok.yeni.gelir += g;
    kok.yeni.gider += d;
  }
  // the old figure is the office's own last BAKİYE; the new one is what the moved lines add up to
  kok.eski.bakiye = bakiyeElle || sonBakiye !== 0 ? sonBakiye : kok.eski.gelir - kok.eski.gider;
  kok.yeni.bakiye = kok.yeni.gelir - kok.yeni.gider;
  kok.fark = kok.eski.bakiye !== kok.yeni.bakiye;
  return { ...kok, durum: kok.fark ? "tasinmaz" : "uygulanacak", ...(kok.fark ? { neden: "bakiye farkı" } : {}) };
}

/** The word the owner types before a tab moves, and the person who types it (K-112). */
export function onayKontrol(onay: { kelime: string }, kim: string, ekip: readonly string[]): KomutSonuc | null {
  if (onay.kelime.trim().toLocaleUpperCase("tr") !== "DEFTERE TAŞI") return reddet("onay_kelimesi_yanlis"); // katman: baslik-degil
  if (!kim || !ekip.includes(kim)) return reddet("profil_yok");
  return null;
}

export type { Kurus };
