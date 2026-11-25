import type { Deger } from "../cekirdek/kayit";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";

/** One tab as the file describes it. `sekmeId` is Google's numeric sheet id. */
export interface SekmeBilgi {
  sekmeId: number;
  ad: string;
  satir: number;
  sutun: number;
}

/** A protected range of one tab. Columns are 0-based, end exclusive. */
export interface KorumaYapisi {
  aciklama: string;
  yalnizUyari: boolean;
  baslangicSutun: number;
  bitisSutun: number;
}

/** What a tab is dressed with, beyond its cells: the facts a format step is recognised by. */
export interface SekmeYapisi {
  sekmeId: number;
  ad: string;
  donukSatir: number;
  sutunSayisi: number;
  korumalar: KorumaYapisi[];
  /** Columns whose first data row has a validation, and whether it is a dropdown list. */
  dogrulamalar: { sutun: number; liste: boolean; sert: boolean }[];
  /** Number format pattern of the first data row, by column (only columns that have one). */
  bicimler: Record<number, string>;
  /** Developer metadata of this tab by key. */
  meta: Record<string, string>;
}

export interface DosyaYapisi {
  /** Developer metadata of the whole file by key (`kcd-duzen`). */
  meta: Record<string, string>;
  sekmeler: SekmeYapisi[];
}

export interface DosyaBilgi {
  ad: string;
  /** The file's own spreadsheet locale and time zone, when the service says. `tr_TR` and `Europe/Istanbul` are required. */
  locale?: string;
  saatDilimi?: string;
  sekmeler: SekmeBilgi[];
}

/**
 * The sheets plug (docs/MIMARI.md §2). Every method answers `Sonuc`; a quota or network failure is `kota` or
 * `baglanti_yok`, never a throw. `oku` returns a rectangle of cell text with trailing empty cells and rows kept
 * as the service gives them (possibly ragged); a missing cell is read as "".
 */
/**
 * What the executor's guard read right before the write: the ranges and the values found. A plug behind the relay sends
 * their hash with the write, and the relay refuses (`cakisma`) when the cells hold something else when the write's turn comes.
 */
export interface Beklenen {
  araliklar: readonly string[];
  deger: readonly (readonly (readonly Deger[])[])[];
}

export interface SheetsPlug {
  oku(dosya: string, aralik: string): Promise<Sonuc<Deger[][]>>;
  /** Several ranges of one file in one answer, in the order asked. One failed range fails the whole read. */
  okuCok(dosya: string, araliklar: readonly string[]): Promise<Sonuc<Deger[][][]>>;
  yaz(dosya: string, aralik: string, degerler: Deger[][]): Promise<Sonuc<void>>;
  /**
   * Several ranges of one file in ONE request: all of them are written or none is. The executor sends a command's cells
   * of a file this way, so a stop can never leave half a row.
   */
  yazCok(dosya: string, yazimlar: readonly { aralik: string; degerler: Deger[][] }[], beklenen?: Beklenen): Promise<Sonuc<void>>;
  bilgi(dosya: string): Promise<Sonuc<DosyaBilgi>>;
  /** Structure requests (add a tab, formatting). The request objects are the service's own shape. */
  duzenle(dosya: string, istekler: readonly object[]): Promise<Sonuc<void>>;
  /** Freeze, protection, dropdowns, number formats and metadata of every tab: what a format step is recognised by. */
  yapi(dosya: string): Promise<Sonuc<DosyaYapisi>>;
  /**
   * Optional start-up read (the database plug has it, the Google plug and the fake do not): every tab of these files in
   * ONE request. The answer is a read-only view over what that one request returned; it answers `bilgi`, `oku` and
   * `okuCok` for those files with no network, and hands everything else (and any file or tab it does not hold) to the
   * plug itself. The view is made for one start-up read and thrown away: the plug itself never serves a read from an old
   * snapshot, so a read that follows a write is always fresh. The view's own `onYukle` adds more files to a new view.
   */
  onYukle?(dosyalar: readonly string[]): Promise<Sonuc<SheetsPlug>>;
}

/** What a host gives the adapter: one function that calls a named tool of the Sheets connector. */
export type AracCagir = (arac: string, girdi: Record<string, unknown>) => Promise<unknown>;

const SAYFA_ADI = "Google Sheets";

/** The service answers `{content: {...}}` for some tools and the plain body for others; one wrapper level is removed. */
function govdeAc(yanit: unknown): unknown {
  let y = yanit;
  if (y && typeof y === "object" && !Array.isArray(y) && "payload" in y) y = (y as { payload: unknown }).payload;
  if (y && typeof y === "object" && !Array.isArray(y)) {
    const anahtarlar = Object.keys(y);
    if (anahtarlar.length === 1 && anahtarlar[0] === "content") return (y as { content: unknown }).content;
  }
  return y;
}

export function hataKodu(e: unknown): "kota" | "baglanti_yok" {
  const metin = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  const kod = typeof (e as { status?: unknown })?.status === "number" ? (e as { status: number }).status : 0;
  return kod === 429 || /\b429\b|quota|rate.?limit|too many|RESOURCE_EXHAUSTED/i.test(metin) ? "kota" : "baglanti_yok";
}

function dikdortgen(v: unknown): Deger[][] {
  if (!Array.isArray(v)) return [];
  return v.map((satir) =>
    Array.isArray(satir) ? satir.map((h) => (h === undefined || h === null ? "" : (h as Deger))) : [],
  );
}

/** The real adapter over a connector call. It names the four Sheets tools and nothing else. */
export function sheetsBaglayici(cagir: AracCagir): SheetsPlug {
  async function sar<T>(is: () => Promise<T>): Promise<Sonuc<T>> {
    try {
      return tamam(await is());
    } catch (e) {
      return red(hataKodu(e));
    }
  }
  return {
    oku: (dosya, aralik) =>
      sar(async () => {
        const g = govdeAc(await cagir("get_values", { spreadsheetId: dosya, range: aralik })) as { values?: unknown } | undefined;
        return dikdortgen(g?.values);
      }),
    okuCok: (dosya, araliklar) =>
      sar(async () => {
        const cikti: Deger[][][] = [];
        for (const a of araliklar) {
          const g = govdeAc(await cagir("get_values", { spreadsheetId: dosya, range: a })) as { values?: unknown } | undefined;
          cikti.push(dikdortgen(g?.values));
        }
        return cikti;
      }),
    yaz: (dosya, aralik, degerler) =>
      sar(async () => {
        await cagir("update_values", { spreadsheetId: dosya, range: aralik, values: degerler });
      }),
    // The connector has no batched value write: one call per range. Not all-or-nothing on this host.
    yazCok: (dosya, yazimlar) =>
      sar(async () => {
        for (const y of yazimlar) await cagir("update_values", { spreadsheetId: dosya, range: y.aralik, values: y.degerler });
      }),
    bilgi: (dosya) =>
      sar(async () => {
        const g = govdeAc(
          await cagir("get_spreadsheet", { spreadsheetId: dosya, fields: ["spreadsheetId", "properties.title", "properties.locale", "properties.timeZone", "sheets.properties"] }),
        ) as { properties?: { title?: string; locale?: string; timeZone?: string }; sheets?: { properties?: { sheetId?: number; title?: string; gridProperties?: { rowCount?: number; columnCount?: number } } }[] } | undefined;
        if (!g || !Array.isArray(g.sheets)) throw new Error("get_spreadsheet: no sheets");
        return {
          ad: g.properties?.title ?? "",
          ...(g.properties?.locale ? { locale: g.properties.locale } : {}),
          ...(g.properties?.timeZone ? { saatDilimi: g.properties.timeZone } : {}),
          sekmeler: g.sheets.map((s) => ({
            sekmeId: s.properties?.sheetId ?? 0,
            ad: s.properties?.title ?? "",
            satir: s.properties?.gridProperties?.rowCount ?? 0,
            sutun: s.properties?.gridProperties?.columnCount ?? 0,
          })),
        };
      }),
    duzenle: (dosya, istekler) =>
      sar(async () => {
        await cagir("update_spreadsheet", { spreadsheetId: dosya, requests: istekler });
      }),
    yapi: (dosya) =>
      sar(async () => {
        const kisa = govdeAc(await cagir("get_spreadsheet", { spreadsheetId: dosya, fields: ["sheets.properties.title"] })) as { sheets?: { properties?: { title?: string } }[] } | undefined;
        const araliklar = (kisa?.sheets ?? []).map((x) => `'${(x.properties?.title ?? "").replace(/'/g, "''")}'!A2:BZ2`);
        const g = govdeAc(
          await cagir("get_spreadsheet", {
            spreadsheetId: dosya,
            includeGridData: true,
            ranges: araliklar,
            fields: ["developerMetadata", "sheets.properties", "sheets.protectedRanges", "sheets.developerMetadata", "sheets.data.rowData.values.dataValidation", "sheets.data.rowData.values.userEnteredFormat.numberFormat"],
          }),
        );
        if (!g || typeof g !== "object") throw new Error("get_spreadsheet: empty");
        return yapiCoz(g);
      }),
  };
}

/** The Claude artifact host. Absent here, so every call answers `baglanti_yok` instead of throwing. */
export function sheetsClaude(): SheetsPlug {
  const cagir: AracCagir = async (arac, girdi) => {
    const k = (globalThis as { claude?: { use?: (ad: string) => { callTool?: (s: string, a: string, g: unknown) => Promise<unknown> } } }).claude;
    const arac0 = k?.use?.("mcp")?.callTool;
    if (typeof arac0 !== "function") throw new Error("claude_yok");
    return arac0(SAYFA_ADI, arac, girdi);
  };
  return sheetsBaglayici(cagir);
}

type Json = Record<string, unknown>;
const dizi = (x: unknown): Json[] => (Array.isArray(x) ? (x as Json[]) : []);
const sayi = (x: unknown, yedek = 0): number => (typeof x === "number" ? x : yedek);

function metaToplu(x: unknown): Record<string, string> {
  const o: Record<string, string> = {};
  for (const m of dizi(x)) if (typeof m.metadataKey === "string") o[m.metadataKey] = typeof m.metadataValue === "string" ? m.metadataValue : "";
  return o;
}

/** Turns the service's description of a spreadsheet (fields mask of the format run) into `DosyaYapisi`. Pure. */
export function yapiCoz(g: unknown): DosyaYapisi {
  const kok = (g ?? {}) as Json;
  const sekmeler: SekmeYapisi[] = dizi(kok.sheets).map((sh) => {
    const ozellik = (sh.properties ?? {}) as Json;
    const izgara = (ozellik.gridProperties ?? {}) as Json;
    const satir = dizi(dizi(sh.data)[0]?.rowData)[0];
    const hucreler = dizi(satir?.values);
    const dogrulamalar: SekmeYapisi["dogrulamalar"] = [];
    const bicimler: Record<number, string> = {};
    hucreler.forEach((h, i) => {
      const v = h.dataValidation as Json | undefined;
      if (v) {
        const kosul = (v.condition ?? {}) as Json;
        dogrulamalar.push({ sutun: i, liste: kosul.type === "ONE_OF_LIST", sert: v.strict === true }); // katman: baslik-degil
      }
      const f = ((h.userEnteredFormat ?? {}) as Json).numberFormat as Json | undefined;
      if (f && typeof f.pattern === "string") bicimler[i] = f.pattern;
    });
    return {
      sekmeId: sayi(ozellik.sheetId),
      ad: typeof ozellik.title === "string" ? ozellik.title : "",
      donukSatir: sayi(izgara.frozenRowCount),
      sutunSayisi: sayi(izgara.columnCount),
      korumalar: dizi(sh.protectedRanges).map((r) => {
        const aralik = (r.range ?? {}) as Json;
        return { aciklama: typeof r.description === "string" ? r.description : "", yalnizUyari: r.warningOnly === true, baslangicSutun: sayi(aralik.startColumnIndex), bitisSutun: sayi(aralik.endColumnIndex, sayi(aralik.startColumnIndex) + 1) };
      }),
      dogrulamalar,
      bicimler,
      meta: metaToplu(sh.developerMetadata),
    };
  });
  return { meta: metaToplu(kok.developerMetadata), sekmeler };
}
