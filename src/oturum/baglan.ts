import type { Deger } from "../cekirdek/kayit";
import type { HataKodu } from "../cekirdek/hata";
import { baslikNorm } from "../cekirdek/metin";
import type { Red } from "../cekirdek/yanit";
import type { DosyaBilgi, SheetsPlug } from "../google/sheets";
import { sekmeAdi } from "../google/a1";
import { BAGLANTI_SEKME_AD } from "../sema/baglanti";
import { gelirSekmeleri, TUR, turTanimiAl } from "../sema/tur";
import { kayitlariOku, type Sorun, type TabloOkuma } from "../veri/oku";
import { baglantiCoz, type Baglanti, type BaglantiSorunu, type SekmeBaglama, type Sekmeler } from "./baglanti";

/** One tab of one bound file, as this session read it. */
export interface TabloIcerik {
  sekme: SekmeBaglama;
  /** The tab's title in the file right now. A renamed tab keeps its sheet id; writes address it by this title. */
  baslik: string | null;
  /** Records and findings, for a tab whose kind has a schema. */
  okuma: TabloOkuma | null;
  /** The raw cells as read (heading row first, from sheet row 1). Always kept: grids and formula views are only cells. */
  ham: Deger[][] | null;
  /** Why this tab is blank (not found in the file, or the file could not be read). */
  hata: HataKodu | null;
}

export interface DosyaIcerik {
  rol: string;
  id: string;
  tablolar: TabloIcerik[];
  /** The whole file could not be read: every tab of it is blank and offers "Yeniden dene". */
  hata: HataKodu | null;
  /** The file's own locale or time zone is wrong: nothing in it is parsed (genel.md §6.1). */
  localeSorunu: boolean;
}

export type MagazaDurumu = "bagli" | "ulasilamadi" | "baglanti_hatali";

export interface Magaza {
  durum: MagazaDurumu;
  baglanti: Baglanti | null;
  /** Errors that stopped binding; empty when bound. */
  hatalar: Red[];
  baglantiSorunlari: BaglantiSorunu[];
  dosyalar: Record<string, DosyaIcerik>;
  /** Findings of every tab read, each with its place. */
  sorunlar: { rol: string; tablo: string; sorun: Sorun }[];
  /**
   * The connection file's AYARLAR and EKİP as writable tabs (role `baglanti`): the settings, the team and the Resmî
   * tablolar are rows of these. Absent when the file lacks them.
   */
  baglantiDosyasi?: DosyaIcerik;
  /** The installation number this session bound with, kept so a re-read of the connection file binds the same way. */
  kurulumNo?: string;
  /** Files that read blank. A table appears only when its read passed (K-029). */
  basarisiz: string[];
}

export interface BaglanGirdi {
  sheets: SheetsPlug;
  baglantiDosyasi: string;
  kurulumNo?: string;
  /** "Okunuyor · 3 / 7": the connection file counts as one. */
  ilerleme?: (okunan: number, toplam: number) => void;
}

const AZAMI_ESZAMANLI = 2;
const SON_SUTUN = "BZ";
/** The most rows of one tab of the connection file the program reads (a tab longer than this is refused, not cut). */
const BAGLANTI_SEKME_EN_COK_SATIR = 20_000;

const BOS: Magaza = { durum: "ulasilamadi", baglanti: null, hatalar: [], baglantiSorunlari: [], dosyalar: {}, sorunlar: [], basarisiz: [] };

/** Müvekkiller, then the dosya lists, hearings, the app records, Gelir, Masraf. */
export function okumaSirasi(b: Baglanti): string[] {
  const sira = ["muvekkil", "dosya", "durusma", "uygulama", "gelir"];
  const masraf = Object.keys(b.tablolar).filter((r) => r.startsWith("masraf:")).sort();
  return [...sira, ...masraf].filter((r) => b.tablolar[r]);
}

/** A table appears only when its read passed. */
export function tabloHazirMi(t: TabloIcerik): boolean {
  return t.hata === null && (t.okuma !== null || t.ham !== null);
}

async function havuz<T>(isler: readonly (() => Promise<T>)[], en: number): Promise<T[]> {
  const sonuc: T[] = new Array<T>(isler.length);
  let sira = 0;
  const isci = async () => {
    for (;;) {
      const i = sira++;
      const is = isler[i];
      if (!is) return;
      sonuc[i] = await is();
    }
  };
  await Promise.all(Array.from({ length: Math.min(en, isler.length) }, isci));
  return sonuc;
}

const yerelDogru = (b: DosyaBilgi): boolean => (b.locale === undefined || b.locale === "tr_TR") && (b.saatDilimi === undefined || b.saatDilimi === "Europe/Istanbul");

/** One tab from its cells (heading row first, from sheet row 1): the records and findings of its kind, and the raw cells. */
export function tabloKur(rol: string, s: SekmeBaglama, baslik: string, grid: Deger[][]): TabloIcerik {
  const tanim = turTanimiAl(rol, s.tur);
  if (!tanim) return { sekme: s, baslik, okuma: null, ham: grid, hata: null };
  const okuma = kayitlariOku(grid, tanim.alanlar, {
    baslikSatiri: s.baslikSatiri,
    veriBaslangici: s.veriBaslangici,
    tekil: tanim.tekil,
    ...(tanim.bilesik ? { bilesik: tanim.bilesik } : {}),
  });
  return { sekme: s, baslik, okuma, ham: grid, hata: null };
}

export async function dosyaOku(sheets: SheetsPlug, b: Baglanti, rol: string): Promise<{ dosya: DosyaIcerik; sorunlar: Magaza["sorunlar"] }> {
  const t = b.tablolar[rol];
  const bos = (hata: HataKodu | null, localeSorunu = false): DosyaIcerik => ({ rol, id: t?.id ?? "", tablolar: [], hata, localeSorunu });
  if (!t) return { dosya: bos("baglanti_rol_yok"), sorunlar: [] };
  const bilgi = await sheets.bilgi(t.id);
  if (!bilgi.ok) return { dosya: bos(bilgi.kod), sorunlar: [] };
  if (!yerelDogru(bilgi.deger)) return { dosya: bos("baglanti_locale", true), sorunlar: [] };

  const bagli: SekmeBaglama[] =
    rol === "gelir"
      ? gelirSekmeleri(bilgi.deger.sekmeler, b.anaBuro).map((g) => ({ sheetId: g.sekmeId, ad: g.ad, tur: g.tur, baslikSatiri: g.tur === "AY_TABLOSU" ? 3 : 1, veriBaslangici: g.tur === "AY_TABLOSU" ? 4 : 2, muvekkil: [] }))
      : (b.sekmeler[rol] ?? []);

  const bulunan = bagli.map((s) => ({ s, baslik: bilgi.deger.sekmeler.find((x) => x.sekmeId === s.sheetId)?.ad ?? null }));
  const okunacak = bulunan.filter((x) => x.baslik !== null);
  const oku = okunacak.length ? await sheets.okuCok(t.id, okunacak.map((x) => `${sekmeAdi(x.baslik ?? "")}!A1:${SON_SUTUN}`)) : null;
  if (oku && !oku.ok) return { dosya: bos(oku.kod), sorunlar: [] };

  const sorunlar: Magaza["sorunlar"] = [];
  const tablolar: TabloIcerik[] = bulunan.map((x) => {
    if (x.baslik === null) return { sekme: x.s, baslik: null, okuma: null, ham: null, hata: "sekme_yok" as const };
    const grid = oku?.ok ? (oku.deger[okunacak.findIndex((o) => o.s === x.s)] ?? []) : [];
    const t = tabloKur(rol, x.s, x.baslik, grid);
    for (const sorun of t.okuma?.sorunlar ?? []) sorunlar.push({ rol, tablo: x.s.ad, sorun });
    return t;
  });
  return { dosya: { rol, id: t.id, tablolar, hata: null, localeSorunu: false }, sorunlar };
}

/** The connection file's cells and tab list, or the Magaza that says why it could not be read. */
async function baglantiHamOku(sheets: SheetsPlug, id: string): Promise<{ b0: { deger: DosyaBilgi }; sekmeler: Sekmeler } | { magaza: Magaza }> {
  const b0 = await sheets.bilgi(id);
  if (!b0.ok) return { magaza: { ...BOS, durum: "ulasilamadi", hatalar: [{ kod: b0.kod }] } };
  if (!yerelDogru(b0.deger)) return { magaza: { ...BOS, durum: "baglanti_hatali", hatalar: [{ kod: "baglanti_locale", p: { rol: "bağlantı" } }] } };
  const adlar = Object.values(BAGLANTI_SEKME_AD);
  const varOlan = adlar.filter((a) => b0.deger.sekmeler.some((s) => baslikNorm(s.ad) === baslikNorm(a)));
  // each tab is read to its last row (its own size from the file's tab list), never cut at a fixed row; a tab longer than the
  // limit is refused with a reason rather than read in part
  const satirlari = varOlan.map((a) => b0.deger.sekmeler.find((s) => baslikNorm(s.ad) === baslikNorm(a))?.satir ?? 1);
  if (satirlari.some((n) => n > BAGLANTI_SEKME_EN_COK_SATIR)) return { magaza: { ...BOS, durum: "baglanti_hatali", hatalar: [{ kod: "baglanti_sekme_cok_uzun" }] } };
  const bagOku = varOlan.length ? await sheets.okuCok(id, varOlan.map((a, i) => `${sekmeAdi(a)}!A1:Z${Math.max(1, satirlari[i] ?? 1)}`)) : null;
  if (bagOku && !bagOku.ok) return { magaza: { ...BOS, durum: "ulasilamadi", hatalar: [{ kod: bagOku.kod }] } };
  const sekmeler: Sekmeler = {};
  varOlan.forEach((a, i) => {
    sekmeler[a] = bagOku?.ok ? (bagOku.deger[i] ?? []) : [];
  });
  return { b0, sekmeler };
}

/**
 * The calendar bindings change only with a full read of the office. A session that took a switched calendar while still
 * holding records read before the switch could write a date there that the switch had marked "leave it alone".
 */
function takvimleriKoru(eski: Baglanti, yeni: Baglanti): Baglanti {
  const klasorMu = (b: Baglanti, id: string) => b.klasorler.some((k) => k.id === id);
  return { ...yeni, takvimler: eski.takvimler, saltOkunur: [...yeni.saltOkunur.filter((x) => klasorMu(yeni, x)), ...eski.saltOkunur.filter((x) => !klasorMu(eski, x))] };
}

/**
 * After a write to the connection file: its tabs are read again and bound again, so the screens and the next plan see
 * what the sheet holds. The files themselves are not touched.
 */
export async function baglantiyiYenile(m: Magaza, sheets: SheetsPlug, id: string): Promise<Magaza | null> {
  const on = await baglantiHamOku(sheets, id);
  if ("magaza" in on) return null;
  const coz = baglantiCoz(on.sekmeler, m.kurulumNo ?? "");
  if (!coz.ok) return null;
  return { ...m, baglanti: m.baglanti ? takvimleriKoru(m.baglanti, coz.deger) : coz.deger, baglantiSorunlari: coz.sorunlar, baglantiDosyasi: baglantiTablolari(id, on.sekmeler, on.b0.deger) };
}

/** The connection file's writable tabs, built from the cells already read and the file's sheet ids. */
export function baglantiTablolari(id: string, sekmeler: Sekmeler, bilgi: DosyaBilgi): DosyaIcerik {
  const tablolar: TabloIcerik[] = [];
  for (const [tur, ad] of [[TUR.ayar, BAGLANTI_SEKME_AD.ayar], [TUR.ekip, BAGLANTI_SEKME_AD.ekip]] as const) {
    const baslik = bilgi.sekmeler.find((x) => baslikNorm(x.ad) === baslikNorm(ad));
    const anahtar = Object.keys(sekmeler).find((k) => baslikNorm(k) === baslikNorm(ad));
    const tanim = turTanimiAl("baglanti", tur);
    if (!baslik || !anahtar || !tanim) continue;
    const grid = sekmeler[anahtar] ?? [];
    const okuma = kayitlariOku(grid, tanim.alanlar, { baslikSatiri: 1, veriBaslangici: 2 });
    tablolar.push({ sekme: { sheetId: baslik.sekmeId, ad: baslik.ad, tur, baslikSatiri: 1, veriBaslangici: 2, muvekkil: [] }, baslik: baslik.ad, okuma, ham: grid.map((r) => [...r]), hata: null });
  }
  return { rol: "baglanti", id, tablolar, hata: null, localeSorunu: false };
}

/**
 * The "Tablolara bağlan" read. Reads the connection file, binds it, then every bound file in order, at most two in
 * flight, one batched request per file. Google unreachable at the connection file shows nothing at all (K-031). A
 * file that fails stays blank with its own reason (K-029). Nothing is written and nothing is kept outside the sheets.
 */
export async function baglan(g: BaglanGirdi): Promise<Magaza> {
  let okunan = 0;
  const ilerle = (toplam: number) => g.ilerleme?.(++okunan, toplam);

  // database mode: the connection file in one request, then every bound file in one more (the plug offers `onYukle`);
  // the views only answer this start-up read, the session's own plug is never served from them
  let sheets: SheetsPlug = g.sheets;
  const yukle = async (idler: readonly string[]) => {
    if (!sheets.onYukle) return;
    const v = await sheets.onYukle(idler);
    if (v.ok) sheets = v.deger; // a failed one-request read is not an error here: the reads below go to the plug and fail or succeed there
  };
  await yukle([g.baglantiDosyasi]);
  const on = await baglantiHamOku(sheets, g.baglantiDosyasi);
  if ("magaza" in on) return on.magaza;
  const { b0, sekmeler } = on;

  const coz = baglantiCoz(sekmeler, g.kurulumNo ?? "");
  if (!coz.ok) return { ...BOS, durum: "baglanti_hatali", hatalar: coz.hatalar };
  const b = coz.deger;
  const sira = okumaSirasi(b);
  const toplam = sira.length + 1;
  ilerle(toplam);
  await yukle([...new Set(sira.map((r) => b.tablolar[r]?.id).filter((x): x is string => !!x))]);

  const sonuclar = await havuz(
    sira.map((rol) => async () => {
      const r = await dosyaOku(sheets, b, rol);
      ilerle(toplam);
      return r;
    }),
    AZAMI_ESZAMANLI,
  );

  const dosyalar: Record<string, DosyaIcerik> = {};
  const sorunlar: Magaza["sorunlar"] = [];
  const basarisiz: string[] = [];
  for (const r of sonuclar) {
    dosyalar[r.dosya.rol] = r.dosya;
    sorunlar.push(...r.sorunlar);
    if (r.dosya.hata) basarisiz.push(r.dosya.rol);
  }
  const baglantiDosyasi = baglantiTablolari(g.baglantiDosyasi, sekmeler, b0.deger);
  return { durum: "bagli", baglanti: b, hatalar: [], baglantiSorunlari: coz.sorunlar, dosyalar, sorunlar, basarisiz, baglantiDosyasi, kurulumNo: g.kurulumNo ?? "" };
}
