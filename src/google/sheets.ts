import type { Deger } from "../cekirdek/kayit";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";

/** One tab as the file describes it. `sekmeId` is Google's numeric sheet id. */
export interface SekmeBilgi {
  sekmeId: number;
  ad: string;
  satir: number;
  sutun: number;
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
export interface SheetsPlug {
  oku(dosya: string, aralik: string): Promise<Sonuc<Deger[][]>>;
  /** Several ranges of one file in one answer, in the order asked. One failed range fails the whole read. */
  okuCok(dosya: string, araliklar: readonly string[]): Promise<Sonuc<Deger[][][]>>;
  yaz(dosya: string, aralik: string, degerler: Deger[][]): Promise<Sonuc<void>>;
  bilgi(dosya: string): Promise<Sonuc<DosyaBilgi>>;
  /** Structure requests (add a tab, formatting). The request objects are the service's own shape. */
  duzenle(dosya: string, istekler: readonly object[]): Promise<Sonuc<void>>;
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
