import { kayitAnahtari } from "../../cekirdek/kayit";
import { baslikNorm } from "../../cekirdek/metin";
import type { AlanBaslik } from "../../sema/baslik";
import { GOREV_ALAN, NOT_ALAN, SURE_ALAN } from "../../sema/kayitlar";
import { tabloOku } from "../../sema/oku";
import { anlik, bos, durumKat, ggAa, katla, saatNorm } from "./kural";
import type { EtkinlikKaydi, KayitDeposu } from "./tipler";

export interface GorevSatir {
  kayitNo: string;
  is: string;
  son?: string;
  saat?: string;
  dosya?: string;
  sorumlu: string;
  tur?: string;
  durum: "Açık" | "Tamamlandı" | "İptal";
  gecikti: boolean;
  sonrakiAdim?: "Dilekçeyi yaz";
}

export interface GorevSorgu {
  dosya?: string;
  durum?: "acik" | "tamam" | "hepsi";
  turDahil?: readonly string[];
  turHaric?: readonly string[];
  kim?: string;
  filtre: "benim" | "herkes";
  simdi: Date;
}

export function gorevListesi(store: KayitDeposu, p: GorevSorgu): GorevSatir[] {
  const kim = p.kim ?? store.kim;
  const haric = (p.turHaric ?? []).map(katla);
  const dahil = p.turDahil?.map(katla);
  const bugunGun = anlik(p.simdi).gun;
  const satirlar: GorevSatir[] = [];
  for (const g of store.gorevler) {
    if (p.dosya && !esit(g.dosyaNo, p.dosya)) continue;
    const kat = durumKat(g.durum);
    if ((p.durum === "acik" && kat !== "acik") || (p.durum === "tamam" && kat !== "tamam")) continue;
    const tur = g.tur?.trim() ?? "";
    const tk = katla(tur);
    if ((dahil && !dahil.includes(tk)) || haric.includes(tk)) continue;
    if (p.filtre === "benim" && katla(g.sorumlu) !== katla(kim)) continue;
    const son = g.son?.trim() ?? "";
    const satir: GorevSatir = {
      kayitNo: g.kayitNo,
      is: g.is,
      sorumlu: g.sorumlu,
      durum: kat === "tamam" ? "Tamamlandı" : kat === "iptal" ? "İptal" : "Açık",
      gecikti: kat === "acik" && son !== "" && son < bugunGun,
    };
    if (son) satir.son = son;
    const saat = g.saat?.trim() ?? "";
    if (saat) satir.saat = saat;
    if (g.dosyaNo) satir.dosya = g.dosyaNo;
    if (tur) satir.tur = tur;
    if (tk === katla("Dilekçe")) satir.sonrakiAdim = "Dilekçeyi yaz";
    satirlar.push(satir);
  }
  satirlar.sort((a, b) => {
    const as = a.son ?? "9999-99-99";
    const bs = b.son ?? "9999-99-99";
    if (as !== bs) return as < bs ? -1 : 1;
    const sa = a.saat ?? "";
    const sb = b.saat ?? "";
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  });
  return satirlar;
}

export interface ToplantiOzet {
  sonraki?: { tarih: string; saat: string };
  yapilan: number;
  metin: string;
}

export interface ToplantiSatir {
  son?: string | null;
  saat?: string | null;
  durum?: string | null;
}

/** Derived meeting line: upcoming one, and how many are already past. İptal is left out. */
export function toplantiMetni(satirlar: readonly ToplantiSatir[], simdi: Date): ToplantiOzet {
  const sim = anlik(simdi).yazi;
  let yapilan = 0;
  let sonraki: { tarih: string; saat: string; anahtar: string } | null = null;
  for (const s of satirlar) {
    if (durumKat(s.durum) === "iptal" || bos(s.son)) continue;
    const tarih = s.son?.trim() ?? "";
    const saat = s.saat?.trim() ? (saatNorm(s.saat) ?? s.saat.trim()) : "";
    const anahtar = `${tarih} ${saat || "00:00"}`;
    if (anahtar < sim) {
      yapilan += 1;
      continue;
    }
    if (!sonraki || anahtar < sonraki.anahtar) sonraki = { tarih, saat, anahtar };
  }
  const parca: string[] = [];
  if (sonraki) parca.push(sonraki.saat ? `sonraki ${ggAa(sonraki.tarih)} ${sonraki.saat}` : `sonraki ${ggAa(sonraki.tarih)}`);
  if (yapilan > 0) parca.push(`${yapilan} toplantı yapıldı`);
  const ozet: ToplantiOzet = { yapilan, metin: parca.join(" · ") };
  if (sonraki) ozet.sonraki = { tarih: sonraki.tarih, saat: sonraki.saat };
  return ozet;
}

export function toplantiTarihleri(store: KayitDeposu, dosya: string, simdi: Date): ToplantiOzet {
  const satirlar = store.gorevler.filter((g) => esit(g.dosyaNo, dosya) && katla(g.tur ?? "") === katla("Toplantı"));
  return toplantiMetni(satirlar, simdi);
}

export interface GecmisSatir {
  saat: string;
  tur: "olay" | "yazisma" | "not";
  baslik: string;
  kim: string;
  ayrinti?: string;
}

export interface GecmisGun {
  gun: string;
  satirlar: GecmisSatir[];
}

export function dosyaGecmisi(store: KayitDeposu, dosya: string, filtre: "tumu" | "olaylar" | "yazismalar" | "notlar"): GecmisGun[] {
  const bagli = new Set<string>([katla(dosya)]);
  for (const g of store.gorevler) if (esit(g.dosyaNo, dosya)) bagli.add(katla(g.kayitNo));
  for (const n of store.notlar) if (esit(n.kayit, dosya)) bagli.add(katla(n.kayitNo));
  for (const y of store.yazismalar ?? []) if (esit(y.dosyaNo, dosya)) bagli.add(katla(y.kayitNo));
  const ham: { gun: string; saat: string; satir: GecmisSatir }[] = [];
  if (filtre === "tumu" || filtre === "olaylar") {
    for (const e of store.etkinlik) {
      if (!bagli.has(katla(e.kayit))) continue;
      const z = bol(e.zaman);
      ham.push({ gun: z.gun, saat: z.saat, satir: { saat: z.saat, tur: "olay", baslik: e.olay, kim: e.kim } });
    }
  }
  if (filtre === "tumu" || filtre === "notlar") {
    for (const n of store.notlar) {
      if (!esit(n.kayit, dosya)) continue;
      const z = bol(n.tarih);
      const satir: GecmisSatir = { saat: z.saat, tur: "not", baslik: n.metin, kim: n.kim };
      if (n.tur.startsWith("hesap|")) satir.ayrinti = "Hesap"; // the stored period is data, not a label
      else if (katla(n.tur) !== katla("not")) satir.ayrinti = n.tur;
      ham.push({ gun: z.gun, saat: z.saat, satir });
    }
  }
  if (filtre === "tumu" || filtre === "yazismalar") {
    for (const y of store.yazismalar ?? []) {
      if (!esit(y.dosyaNo, dosya)) continue;
      const z = bol(y.tarih);
      ham.push({
        gun: z.gun,
        saat: z.saat,
        satir: { saat: z.saat, tur: "yazisma", baslik: y.konu, kim: y.kim, ayrinti: y.kanal },
      });
    }
  }
  ham.sort((a, b) => (a.gun === b.gun ? (a.saat < b.saat ? 1 : a.saat > b.saat ? -1 : 0) : a.gun < b.gun ? 1 : -1));
  const gunler: GecmisGun[] = [];
  for (const h of ham) {
    const son = gunler[gunler.length - 1];
    if (!son || son.gun !== h.gun) gunler.push({ gun: h.gun, satirlar: [h.satir] });
    else son.satirlar.push(h.satir);
  }
  return gunler;
}

export interface NotSatir {
  kayitNo: string;
  metin: string;
  tur: string;
  kim: string;
  tarih: string;
  kayit: string;
  kayitAdi: string;
}

export function notlar(store: KayitDeposu, p: { dosya?: string; m?: string }): NotSatir[] {
  const hedef = p.dosya ?? p.m ?? "";
  if (!hedef) return [];
  return store.notlar
    .filter((n) => esit(n.kayit, hedef))
    .map((n) => ({ kayitNo: n.kayitNo, metin: n.metin, tur: n.tur, kim: n.kim, tarih: n.tarih, kayit: n.kayit, kayitAdi: n.kayitAdi }))
    .sort((a, b) => (a.tarih < b.tarih ? 1 : a.tarih > b.tarih ? -1 : 0));
}

export interface DenetimSatir {
  zaman: string;
  kim: string;
  tur: "degisiklik" | "silme" | "uyari" | "sistem";
  kayit: string;
  ne: string;
}

export function denetimKaydi(
  store: KayitDeposu,
  p: { arama?: string; kim?: string; tur?: "tumu" | "degisiklik" | "silme" | "uyari" | "sistem" },
): DenetimSatir[] {
  const aranan = p.arama?.trim() ?? "";
  return store.etkinlik
    .map((e) => ({ zaman: e.zaman, kim: e.kim, tur: denetimTur(e), kayit: e.kayit, ne: e.olay }))
    .filter((s) => {
      if (p.tur && p.tur !== "tumu" && s.tur !== p.tur) return false;
      if (p.kim && katla(s.kim) !== katla(p.kim)) return false;
      if (!aranan) return true;
      const yigin = baslikNorm(`${s.ne} ${s.kayit} ${s.kim}`);
      return yigin.includes(baslikNorm(aranan));
    })
    .sort((a, b) => (a.zaman < b.zaman ? 1 : a.zaman > b.zaman ? -1 : 0));
}

function denetimTur(e: EtkinlikKaydi): DenetimSatir["tur"] {
  if (icerir(e.olay, "silindi") || icerir(e.olay, "silinenler") || icerir(e.olay, "çıkarıldı")) return "silme";
  if (icerir(e.olay, "onaylandı")) return "uyari";
  if (bos(e.kim) || katla(e.kim) === katla("Sistem")) return "sistem";
  return "degisiklik";
}

function icerir(olay: string, ornek: string): boolean {
  return baslikNorm(olay).includes(baslikNorm(ornek));
}

function esit(a: string | null | undefined, b: string | null | undefined): boolean {
  return !bos(a) && katla(a ?? "") === katla(b ?? "");
}

function bol(zaman: string): { gun: string; saat: string } {
  const p = zaman.trim().split(/\s+/);
  return { gun: p[0] ?? "", saat: p[1] ?? "" };
}

export interface DosyaGorev {
  kayit: string;
  gorev: string;
  durum: string;
  /** "Toplantı" for a meeting row. */
  tur: string;
  /** The day it was finished, as the sheet shows it; empty while open. */
  tamamlanma: string;
  /** The last day and the hour as the sheet shows them; empty when none. */
  son: string;
  saat: string;
  sorumlu: string;
}

export interface DosyaNot {
  kayit: string;
  metin: string;
  /** Who wrote it and when, as the sheet shows them. */
  kim: string;
  tarih: string;
  /** The type cell as written; a saved calculation carries its stored table periods here (`hesap|…`). */
  tur?: string;
}

function emekliKume(emekli?: readonly string[]): Set<string> {
  const kume = new Set<string>();
  for (const no of emekli ?? []) {
    const n = no.trim();
    if (n) kume.add(kayitAnahtari(n));
  }
  return kume;
}

function izgara(grid: string[][] | undefined, alanlar: readonly AlanBaslik[], kimlik: string): Record<string, string>[] {
  if (!grid || grid.length < 2) return [];
  let okunan = tabloOku(grid[0] ?? [], grid.slice(1), alanlar);
  if (okunan.ok && okunan.deger.eksik.includes(kimlik) && grid.length > 2) okunan = tabloOku(grid[1] ?? [], grid.slice(2), alanlar);
  return okunan.ok ? okunan.deger.satirlar : [];
}

/** Every görev row in the read. A missing grid is empty. */
export function gorevSatirlari(grid: string[][] | undefined, emekli?: readonly string[]): DosyaGorev[] {
  const kume = emekliKume(emekli);
  return izgara(grid, GOREV_ALAN, "kayit")
    .filter((s) => !kume.has(kayitAnahtari(s.kayit ?? "")))
    .map((s) => ({ kayit: s.kayit ?? "", gorev: s.gorev ?? "", durum: s.durum ?? "", tur: s.tur ?? "", tamamlanma: s.tamamlanma ?? "", son: s.son ?? "", saat: s.saat ?? "", sorumlu: s.sorumlu ?? "" }));
}

/** Rows already in the read cache. A missing grid is empty; nothing is invented. */
export function dosyaGorevleri(grid: string[][] | undefined, dosyaNo: string, emekli?: readonly string[]): DosyaGorev[] {
  const kume = emekliKume(emekli);
  return izgara(grid, GOREV_ALAN, "kayit")
    .filter((s) => s.dosyaNo === dosyaNo && !kume.has(kayitAnahtari(s.kayit ?? "")))
    .map((s) => ({ kayit: s.kayit ?? "", gorev: s.gorev ?? "", durum: s.durum ?? "", tur: s.tur ?? "", tamamlanma: s.tamamlanma ?? "", son: s.son ?? "", saat: s.saat ?? "", sorumlu: s.sorumlu ?? "" }));
}

/** NOTLAR may keep a notice on row 1. The note's own kayıt no is KCD NO; KAYIT is the case. */
export function dosyaNotlari(grid: string[][] | undefined, dosyaNo: string, emekli?: readonly string[]): DosyaNot[] {
  const kume = emekliKume(emekli);
  return izgara(grid, NOT_ALAN, "no")
    .filter((s) => s.kayit === dosyaNo && !kume.has(kayitAnahtari(s.no ?? "")))
    .map((s) => ({ kayit: s.no ?? "", metin: s.not ?? "", kim: s.kim ?? "", tarih: s.tarih ?? "", tur: s.tur ?? "" }));
}

/** A görev or toplantı of a client page: the row, and the dosya (or client) it is tied to. */
export interface MuvekkilGorev extends DosyaGorev {
  /** The dosya kayıt no of the row; empty when it is tied to the client only. */
  dosyaNo: string;
}

/** A note of a client page: the row, and the dosya or client number its KAYIT cell holds. */
export interface MuvekkilNot extends DosyaNot {
  bagli: string;
}

const buyuk = (s: string | undefined): string => (s ?? "").trim().toUpperCase();

/**
 * Every görev and toplantı of one client: the rows that carry the client's own number and the rows of the client's dosyalar
 * (`dosyaNolari`). A row is listed once. A missing grid is empty.
 */
export function muvekkilGorevleri(grid: string[][] | undefined, muvekkilNo: string, dosyaNolari: readonly string[], emekli?: readonly string[]): MuvekkilGorev[] {
  const kume = emekliKume(emekli);
  const no = buyuk(muvekkilNo);
  const dosyalar = new Set(dosyaNolari.map(buyuk));
  return izgara(grid, GOREV_ALAN, "kayit")
    .filter((s) => !kume.has(kayitAnahtari(s.kayit ?? "")) && ((no !== "" && buyuk(s.muvekkilNo) === no) || dosyalar.has(buyuk(s.dosyaNo))))
    .map((s) => ({ kayit: s.kayit ?? "", gorev: s.gorev ?? "", durum: s.durum ?? "", tur: s.tur ?? "", tamamlanma: s.tamamlanma ?? "", son: s.son ?? "", saat: s.saat ?? "", sorumlu: s.sorumlu ?? "", dosyaNo: s.dosyaNo ?? "" }));
}

/** The notes written on the client or on any of the client's dosyalar (`nolar`: the client's number and the dosya numbers). */
export function muvekkilNotlari(grid: string[][] | undefined, nolar: readonly string[], emekli?: readonly string[]): MuvekkilNot[] {
  const kume = emekliKume(emekli);
  const hedef = new Set(nolar.map(buyuk));
  return izgara(grid, NOT_ALAN, "no")
    .filter((s) => hedef.has(buyuk(s.kayit)) && !kume.has(kayitAnahtari(s.no ?? "")))
    .map((s) => ({ kayit: s.no ?? "", metin: s.not ?? "", kim: s.kim ?? "", tarih: s.tarih ?? "", tur: s.tur ?? "", bagli: s.kayit ?? "" }));
}

/** A date as the sheet shows it (GG.AA.YYYY or already YYYY-AA-GG) as the day a date field takes; "" when it is neither. */
function gunMetni(s: string | undefined): string {
  const t = (s ?? "").trim();
  const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(t);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return /^\d{4}-\d{2}-\d{2}/.test(t) ? t.slice(0, 10) : "";
}

export type KayitDetayTuru = "gorev" | "not" | "sure";

/**
 * One live row of the görev, not or süre tab with its fields by name, days as `YYYY-AA-GG`: what an edit form starts
 * from. A retired number or a number that is not in the read gives `undefined`.
 */
export function kayitDetayi(grid: string[][] | undefined, tur: KayitDetayTuru, no: string, emekli?: readonly string[]): Record<string, string> | undefined {
  if (emekliKume(emekli).has(kayitAnahtari(no))) return undefined;
  const alanlar = tur === "gorev" ? GOREV_ALAN : tur === "not" ? NOT_ALAN : SURE_ALAN;
  const kimlik = tur === "not" ? "no" : "kayit";
  const satir = izgara(grid, alanlar, kimlik).find((s) => (s[kimlik] ?? "") === no);
  if (!satir) return undefined;
  const cikti: Record<string, string> = { ...satir };
  for (const a of ["son", "bitis", "guvenli", "tamamlanma"]) if (a in cikti) cikti[a] = gunMetni(cikti[a]);
  return cikti;
}

/**
 * The open süre rows of a dosya with their own kayıt no filled in from the SÜRELER grid. The older süre reader looks for a
 * "KAYIT NO" heading and the office's sheet says "KCD NO", so its rows come without a number; a row is found here by its
 * title and last day.
 */
export function sureNolulari<T extends { kayitNo: string; baslik: string; sonGun: string }>(acik: readonly T[], grid: string[][] | undefined, dosyaNo: string): T[] {
  const satirlar = izgara(grid, SURE_ALAN, "kayit").filter((s) => s.dosyaNo === dosyaNo);
  return acik.map((a) => {
    if (a.kayitNo) return a;
    const s = satirlar.find((x) => x.tur === a.baslik && gunMetni(x.son) === a.sonGun);
    return s?.kayit ? { ...a, kayitNo: s.kayit } : a;
  });
}
