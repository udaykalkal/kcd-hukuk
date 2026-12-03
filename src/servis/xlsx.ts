import { zipYap } from "./disaAktar";

/**
 * A small .xlsx writer: one stored zip of the few parts Excel, Numbers and Google Sheets need. No formula is ever written:
 * every text is an inline string, so a cell that starts with = + - @ is only text. Money, dates and times are real numbers
 * with a number format, empty cells are left out.
 */

/** A cell: text, a plain number, money (TL, 2 decimals), a date, a date with time, or a time of day. `null` is an empty cell. */
export type Hucre =
  | null
  | { t: "m"; v: string; kalin?: boolean; sar?: boolean }
  | { t: "s"; v: number }
  | { t: "p"; v: number }
  | { t: "g"; v: number }
  | { t: "z"; v: number }
  | { t: "h"; v: number };

export const metinH = (v: string, secenek: { kalin?: boolean; sar?: boolean } = {}): Hucre => (v === "" ? null : { t: "m", v, ...secenek });
export const sayiH = (v: number): Hucre => ({ t: "s", v });
export const paraH = (v: number): Hucre => ({ t: "p", v });
export const gunH = (v: number): Hucre => ({ t: "g", v });
export const gunSaatH = (v: number): Hucre => ({ t: "z", v });
export const saatH = (v: number): Hucre => ({ t: "h", v });

export interface Sayfa {
  ad: string;
  satirlar: readonly (readonly Hucre[])[];
  /** The first row is the heading row: bold, frozen, with a filter. */
  baslikSatiri?: boolean;
  /** Column widths in characters; a column not listed is 12. */
  genislik?: readonly number[];
}

const ESCAPE: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
// characters XML 1.0 cannot carry (control characters other than tab, new line and carriage return)
// eslint-disable-next-line no-control-regex
const GECERSIZ = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;
/** The longest text one cell holds in Excel. */
export const HUCRE_AZAMI = 32767;

export const xmlKacis = (s: string): string => s.replace(GECERSIZ, "").replace(/[&<>"]/g, (c) => ESCAPE[c] ?? c);

/** A sheet name Excel accepts: no []:*?/\ , no quote at either end, 31 characters at most, never empty. */
export function sayfaAdiTemizle(ad: string): string {
  const t = ad.replace(/[[\]:*?/\\]/g, " ").replace(/\s+/g, " ").trim().replace(/^'+|'+$/g, "").trim();
  return (t.length > 31 ? t.slice(0, 31).trim().replace(/'+$/g, "") : t) || "Sayfa";
}

/** The names of all sheets made valid and unique (compared the way Excel does: case-insensitive, Turkish İ/ı folded). */
export function sayfaAdlari(adlar: readonly string[]): string[] {
  const anahtar = (s: string) => s.toLocaleLowerCase("tr");
  const kullanilan = new Set<string>();
  return adlar.map((ad) => {
    const temiz = sayfaAdiTemizle(ad);
    let aday = temiz;
    for (let n = 2; kullanilan.has(anahtar(aday)); n++) {
      const ek = ` (${n})`;
      aday = `${temiz.slice(0, 31 - ek.length).trim()}${ek}`;
    }
    kullanilan.add(anahtar(aday));
    return aday;
  });
}

/** `0` → `A`, `25` → `Z`, `26` → `AA`. */
export function sutunHarfi(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** The Excel day number of an ISO day (1900 date system); the time of day, when given, is the fraction. */
export function excelGunu(iso: string, saat = ""): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const gun = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000 + 25_569;
  const s = /^(\d{1,2}):(\d{2})/.exec(saat);
  return s ? gun + (Number(s[1]) * 60 + Number(s[2])) / 1440 : gun;
}

// the cell formats: the index is the `s` of a cell
const STIL = { genel: 0, baslik: 1, para: 2, gun: 3, gunSaat: 4, saat: 5, sar: 6, kalin: 7 } as const;

const STILLER = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="4"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="dd\\.mm\\.yyyy"/><numFmt numFmtId="166" formatCode="dd\\.mm\\.yyyy\\ hh:mm"/><numFmt numFmtId="167" formatCode="hh:mm"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="ffe8eef5"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="ff8a99ad"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="8">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="167" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function hucreXml(h: Hucre, ref: string, baslik: boolean): string {
  if (h === null) return "";
  if (h.t === "m") {
    const metin = h.v.length > HUCRE_AZAMI ? `${h.v.slice(0, HUCRE_AZAMI - 1)}…` : h.v;
    const s = baslik ? STIL.baslik : h.kalin ? STIL.kalin : h.sar ? STIL.sar : STIL.genel;
    return `<c r="${ref}" t="inlineStr"${s ? ` s="${s}"` : ""}><is><t xml:space="preserve">${xmlKacis(metin)}</t></is></c>`;
  }
  if (!Number.isFinite(h.v)) return "";
  const s = h.t === "p" ? STIL.para : h.t === "g" ? STIL.gun : h.t === "z" ? STIL.gunSaat : h.t === "h" ? STIL.saat : STIL.genel;
  return `<c r="${ref}"${s ? ` s="${s}"` : ""}><v>${String(h.v)}</v></c>`;
}

function sayfaXml(s: Sayfa): string {
  const sutunSayisi = Math.max(1, ...s.satirlar.map((r) => r.length));
  const son = `${sutunHarfi(sutunSayisi - 1)}${Math.max(1, s.satirlar.length)}`;
  const gorunum = s.baslikSatiri
    ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>`
    : `<sheetViews><sheetView workbookViewId="0"/></sheetViews>`;
  const sutunlar = `<cols>${Array.from({ length: sutunSayisi }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(80, Math.max(6, s.genislik?.[i] ?? 12))}" customWidth="1"/>`).join("")}</cols>`;
  const satirlar = s.satirlar
    .map((r, i) => {
      const hucreler = r.map((h, c) => hucreXml(h, `${sutunHarfi(c)}${i + 1}`, !!s.baslikSatiri && i === 0)).join("");
      return `<row r="${i + 1}"${s.baslikSatiri && i === 0 ? ' ht="30" customHeight="1"' : ""}>${hucreler}</row>`;
    })
    .join("");
  const suzgec = s.baslikSatiri ? `<autoFilter ref="A1:${son}"/>` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${son}"/>${gorunum}<sheetFormatPr defaultRowHeight="15"/>${sutunlar}<sheetData>${satirlar}</sheetData>${suzgec}</worksheet>`;
}

const kodla = (s: string): Uint8Array => new TextEncoder().encode(s);

/** The workbook as bytes. Sheet names are made valid and unique here (`sayfaAdlari`). */
export function xlsxYap(sayfalar: readonly Sayfa[]): Uint8Array {
  const adlar = sayfaAdlari(sayfalar.map((s) => s.ad));
  const n = sayfalar.length;
  const tipler = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sayfalar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
  const kok = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const tanimlar = sayfalar
    .map((s, i) => {
      if (!s.baslikSatiri) return "";
      const sutun = Math.max(1, ...s.satirlar.map((r) => r.length));
      return `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${(adlar[i] ?? "").replace(/'/g, "''")}'!$A$1:$${sutunHarfi(sutun - 1)}$${Math.max(1, s.satirlar.length)}</definedName>`;
    })
    .join("");
  const defter = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${adlar.map((a, i) => `<sheet name="${xmlKacis(a)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>${tanimlar ? `<definedNames>${tanimlar}</definedNames>` : ""}</workbook>`;
  const defterBag = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sayfalar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  return zipYap([
    ["[Content_Types].xml", kodla(tipler)],
    ["_rels/.rels", kodla(kok)],
    ["xl/workbook.xml", kodla(defter)],
    ["xl/_rels/workbook.xml.rels", kodla(defterBag)],
    ["xl/styles.xml", kodla(STILLER)],
    ...sayfalar.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, kodla(sayfaXml(s))] as const),
  ]);
}
