import type { Deger } from "../cekirdek/kayit";
import { kayitAnahtari } from "../cekirdek/kayit";
import type { Sonuc } from "../cekirdek/yanit";
import { tamam } from "../cekirdek/yanit";
import { sekmeAdi, sutunAd } from "../google/a1";
import type { SheetsPlug } from "../google/sheets";
import { baslikEsleGevsek, type AlanBaslik } from "../sema/baslik";

/** Where a tab lives and how its columns are found. */
export interface SekmeBaglami {
  dosyaId: string;
  sekmeId: number;
  ad: string;
  baslikSatiri: number;
  veriBaslangici: number;
  alanlar: readonly AlanBaslik[];
  /** The field holding the kayıt no. For a tab with a composite key this is the first of the two. */
  kayitAlani: string;
  /** A tab with no kayıt no of its own (TAKSİTLER): a row is found by these two fields, as `<anlaşma>/<taksit no>`. */
  bilesik?: readonly [string, string];
  /** A year grid of month blocks: cells are addressed by position, there is no kayıt no. */
  izgara?: boolean;
}

/** The part of a composite number's second field that identifies it: no leading "t", no spaces. */
const parcaNo = (s: string): string => s.replace(/^t/i, "").trim();

/** The key a row is found by: the folded kayıt no, or `<folded first>/<second>` for a composite key. */
export function satirAnahtari(sb: SekmeBaglami, kayitNo: string): string {
  if (!sb.bilesik) return kayitAnahtari(kayitNo);
  const [a = "", b = ""] = kayitNo.split("/");
  return `${kayitAnahtari(a)}/${parcaNo(b)}`;
}

/** The part of a kayıt no that sits in the tab's kayıt column (the whole number, or the first part of a composite one). */
export const kimlikParcasi = (kayitNo: string): string => kayitNo.split("/")[0] ?? "";

/** One read of a tab: the cells, the heading map and where every kayıt no sits. Pure data after the read. */
export interface SekmeAnlik {
  sb: SekmeBaglami;
  /** Row 0 is the heading row (sheet row `sb.baslikSatiri`). */
  grid: Deger[][];
  kolon: Map<string, number>;
  kayitKol: number | null;
  /** Folded kayıt no → sheet rows that carry it. */
  satirlar: Map<string, number[]>;
  /** The last sheet row that carries a kayıt no, or the heading row when none. */
  sonNumarali: number;
  /** A repeated heading makes the tab read-only. */
  yinelenen: boolean;
}

export const SON_SUTUN = "BZ";

export function hucre(a: SekmeAnlik, satir: number, sutun: number): Deger {
  return a.grid[satir - a.sb.baslikSatiri]?.[sutun] ?? "";
}

export function adres(sb: SekmeBaglami, satir: number, sutun: number): string {
  return `${sekmeAdi(sb.ad)}!${sutunAd(sutun + 1)}${satir}`;
}

export function anlikKur(sb: SekmeBaglami, grid: Deger[][]): SekmeAnlik {
  const es = baslikEsleGevsek((grid[0] ?? []).map((h) => String(h ?? "")), sb.alanlar);
  const kolon = new Map(es.eslesen.map((e) => [e.alan, e.sutun] as const));
  const kayitKol = kolon.get(sb.kayitAlani) ?? null;
  const ikinciKol = sb.bilesik ? (kolon.get(sb.bilesik[1]) ?? null) : null;
  const satirlar = new Map<string, number[]>();
  let son = sb.baslikSatiri;
  if (kayitKol !== null && (!sb.bilesik || ikinciKol !== null)) {
    for (let i = sb.veriBaslangici - sb.baslikSatiri; i < grid.length; i++) {
      const ham = String(grid[i]?.[kayitKol] ?? "").trim();
      if (!ham) continue;
      const k = sb.bilesik ? `${kayitAnahtari(ham)}/${parcaNo(String(grid[i]?.[ikinciKol ?? 0] ?? ""))}` : kayitAnahtari(ham);
      satirlar.set(k, [...(satirlar.get(k) ?? []), sb.baslikSatiri + i]);
      son = sb.baslikSatiri + i;
    }
  }
  return { sb, grid, kolon, kayitKol: sb.bilesik && ikinciKol === null ? null : kayitKol, satirlar, sonNumarali: son, yinelenen: es.yinelenen.length > 0 };
}

/** Reads several tabs of one file in one request. */
export async function sekmeleriOku(sheets: SheetsPlug, sekmeler: readonly SekmeBaglami[]): Promise<Sonuc<SekmeAnlik[]>> {
  if (sekmeler.length === 0) return tamam([]);
  const dosya = sekmeler[0]?.dosyaId ?? "";
  const s = await sheets.okuCok(dosya, sekmeler.map((sb) => `${sekmeAdi(sb.ad)}!A${sb.baslikSatiri}:${SON_SUTUN}`));
  if (!s.ok) return s;
  return tamam(sekmeler.map((sb, i) => anlikKur(sb, s.deger[i] ?? [])));
}
