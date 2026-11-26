import { describe, expect, it } from "vitest";
import { crc32 } from "./disaAktar";
import { gunH, gunSaatH, metinH, paraH, sayiH, saatH, sayfaAdiTemizle, sayfaAdlari, sutunHarfi, excelGunu, xlsxYap, xmlKacis, type Hucre } from "./xlsx";
import { hucreleriOku, sayfalariOku, xmlBicimli, zipOku } from "./xlsxOku.testYardim";

const yap = (satirlar: Hucre[][], ek: { baslikSatiri?: boolean; genislik?: number[]; ad?: string } = {}) => {
  const d = zipOku(xlsxYap([{ ad: ek.ad ?? "Sayfa1", satirlar, ...(ek.baslikSatiri ? { baslikSatiri: true } : {}), ...(ek.genislik ? { genislik: ek.genislik } : {}) }]));
  const s = sayfalariOku(d)[0];
  return { d, ad: s?.ad ?? "", xml: s?.xml ?? "", hucreler: hucreleriOku(s?.xml ?? "") };
};

describe("xlsx writer", () => {
  it("is a zip with the parts Excel needs, every one well formed and listed in the content types", () => {
    const { d } = yap([[metinH("a")]]);
    expect([...d.keys()].sort()).toEqual(["[Content_Types].xml", "_rels/.rels", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml"].sort());
    for (const [ad, xml] of d) {
      expect(xml.startsWith("<?xml"), ad).toBe(true);
      expect(xmlBicimli(xml), ad).toBe(true);
    }
    const tipler = d.get("[Content_Types].xml") ?? "";
    expect(tipler).toContain('PartName="/xl/workbook.xml"');
    expect(tipler).toContain('PartName="/xl/worksheets/sheet1.xml"');
    expect(tipler).toContain('PartName="/xl/styles.xml"');
    expect(d.get("_rels/.rels")).toContain('Target="xl/workbook.xml"');
    expect(d.get("xl/_rels/workbook.xml.rels")).toContain('Target="styles.xml"');
  });

  it("stores the zip entries with a correct CRC", () => {
    const b = xlsxYap([{ ad: "A", satirlar: [[metinH("çğışöü")]] }]);
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const adUz = v.getUint16(26, true);
    const boyut = v.getUint32(18, true);
    const veri = b.subarray(30 + adUz, 30 + adUz + boyut);
    expect(v.getUint32(14, true)).toBe(crc32(veri));
  });

  it("writes text as inline strings, numbers with their formats, and leaves empty cells out", () => {
    const { hucreler, xml } = yap([[metinH("Ad"), paraH(1234.5), gunH(46352), gunSaatH(46352.5625), saatH(0.5), sayiH(7), null, metinH("")]]);
    expect(hucreler.get("A1")).toMatchObject({ tur: "metin", deger: "Ad" });
    expect(hucreler.get("B1")).toMatchObject({ tur: "sayi", deger: "1234.5", stil: 2 });
    expect(hucreler.get("C1")).toMatchObject({ tur: "sayi", deger: "46352", stil: 3 });
    expect(hucreler.get("D1")).toMatchObject({ tur: "sayi", stil: 4 });
    expect(hucreler.get("E1")).toMatchObject({ tur: "sayi", stil: 5 });
    expect(hucreler.get("F1")).toMatchObject({ tur: "sayi", deger: "7", stil: 0 });
    expect(hucreler.has("G1")).toBe(false);
    expect(hucreler.has("H1")).toBe(false);
    expect(xml).not.toContain("<f>");
  });

  it("defines the money, date, date-time and time formats and the bold header style", () => {
    const { d } = yap([[metinH("a")]]);
    const st = d.get("xl/styles.xml") ?? "";
    expect(st).toContain('numFmtId="164" formatCode="#,##0.00"');
    expect(st).toContain('numFmtId="165" formatCode="dd\\.mm\\.yyyy"');
    expect(st).toContain('numFmtId="166" formatCode="dd\\.mm\\.yyyy\\ hh:mm"');
    expect(st).toContain('numFmtId="167" formatCode="hh:mm"');
    const xfler = [...(/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(st)?.[1] ?? "").matchAll(/<xf [^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)].map((m) => m[0]);
    expect(xfler).toHaveLength(8);
    expect(xfler[1]).toContain('fontId="1"'); // header: bold
    expect(xfler[1]).toContain('wrapText="1"');
    expect(xfler[2]).toContain('numFmtId="164"');
    expect(xfler[3]).toContain('numFmtId="165"');
    expect(xfler[4]).toContain('numFmtId="166"');
    expect(xfler[5]).toContain('numFmtId="167"');
    expect(st).toContain("<b/>");
  });

  it("freezes the heading row, adds a filter over the whole table and styles the heading", () => {
    const { xml, hucreler, d } = yap([[metinH("A"), metinH("B")], [metinH("x"), sayiH(1)], [metinH("y"), sayiH(2)]], { baslikSatiri: true, genislik: [20, 8], ad: "Davalar" });
    expect(xml).toContain('<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>');
    expect(xml).toContain('<autoFilter ref="A1:B3"/>');
    expect(xml).toContain('<col min="1" max="1" width="20" customWidth="1"/>');
    expect(hucreler.get("A1")?.stil).toBe(1);
    expect(hucreler.get("A2")?.stil).toBe(0);
    expect(d.get("xl/workbook.xml")).toContain("<definedName name=\"_xlnm._FilterDatabase\" localSheetId=\"0\" hidden=\"1\">'Davalar'!$A$1:$B$3</definedName>");
  });

  it("a sheet with no heading row has neither frozen pane nor filter", () => {
    const { xml } = yap([[metinH("a")]]);
    expect(xml).not.toContain("<pane");
    expect(xml).not.toContain("autoFilter");
  });

  it("never lets a cell run: =, +, -, @ stay inline text, no formula element exists", () => {
    const { hucreler, xml } = yap([[metinH("=1+1"), metinH("+SUM(A1)"), metinH("-2+3"), metinH('@cmd|"/c calc"!A1')]]);
    expect(hucreler.get("A1")).toMatchObject({ tur: "metin", deger: "=1+1" });
    expect(hucreler.get("B1")?.deger).toBe("+SUM(A1)");
    expect(hucreler.get("C1")?.deger).toBe("-2+3");
    expect(hucreler.get("D1")?.deger).toBe('@cmd|"/c calc"!A1');
    expect(xml).toContain('t="inlineStr"');
    expect(xml).not.toMatch(/<f[ >]/);
    expect(xml).not.toContain("t=\"str\"");
  });

  it("escapes XML characters and drops the ones XML cannot carry", () => {
    expect(xmlKacis('a & b < c > "d"')).toBe("a &amp; b &lt; c &gt; &quot;d&quot;");
    const { hucreler, xml } = yap([[metinH("A&B <i>\u0001\u0008x</i>")]]);
    expect(xml).toContain("A&amp;B &lt;i&gt;x&lt;/i&gt;");
    expect(hucreler.get("A1")?.deger).toBe("A&B <i>x</i>");
  });

  it("keeps Turkish letters, new lines and spaces exactly", () => {
    const yazi = "İstanbul ığüşöç İĞÜŞÖÇ ı\n  iki boşluk";
    const { hucreler, xml } = yap([[metinH(yazi, { sar: true })]]);
    expect(hucreler.get("A1")?.deger).toBe(yazi);
    expect(hucreler.get("A1")?.stil).toBe(6);
    expect(xml).toContain('xml:space="preserve"');
  });

  it("cuts a text over the 32,767-character cell limit", () => {
    const { hucreler } = yap([[metinH("x".repeat(40000))]]);
    expect(hucreler.get("A1")?.deger.length).toBe(32767);
  });

  it("makes sheet names valid: no []:*?/\\, no quote at the ends, at most 31 characters, never empty", () => {
    expect(sayfaAdiTemizle("Müvekkil [özet]: a/b\\c*d?")).not.toMatch(/[[\]:*?/\\]/);
    expect(sayfaAdiTemizle("'tırnak'")).toBe("tırnak");
    expect(sayfaAdiTemizle("a".repeat(50))).toHaveLength(31);
    expect(sayfaAdiTemizle("   ")).toBe("Sayfa");
    expect(sayfaAdiTemizle("[]")).toBe("Sayfa");
  });

  it("makes sheet names unique, ignoring case and the Turkish İ/ı, and keeps the 31-character limit when numbering", () => {
    const uzun = "Çok uzun bir tablo adı 1234567";
    const a = sayfaAdlari(["Davalar", "DAVALAR", "davalar", "Iş", "ış", uzun, uzun]);
    expect(a[0]).toBe("Davalar");
    expect(a[1]).toBe("DAVALAR (2)");
    expect(a[2]).toBe("davalar (3)");
    expect(new Set(a.map((x) => x.toLocaleLowerCase("tr"))).size).toBe(a.length);
    for (const x of a) expect(x.length).toBeLessThanOrEqual(31);
    expect(a[5]).toBe(uzun.slice(0, 31).trim());
    expect(a[6]?.endsWith("(2)")).toBe(true);
    // the workbook carries the same names
    const d = zipOku(xlsxYap([{ ad: "A:B", satirlar: [] }, { ad: "a b", satirlar: [] }, { ad: "x".repeat(40), satirlar: [] }]));
    expect(sayfalariOku(d).map((s) => s.ad)).toEqual(["A B", "a b (2)", "x".repeat(31)]);
  });

  it("names columns A..Z, AA.. and converts ISO days to Excel day numbers", () => {
    expect([0, 25, 26, 27, 701, 702].map(sutunHarfi)).toEqual(["A", "Z", "AA", "AB", "ZZ", "AAA"]);
    expect(excelGunu("2000-01-01")).toBe(36526);
    expect(excelGunu("2026-11-26")).toBe(46352);
    expect(excelGunu("2026-11-26", "12:00")).toBe(46352.5);
    expect(excelGunu("1899-12-30", "06:00")).toBe(0.25);
    expect(excelGunu("yok")).toBeNull();
  });

  it("an empty workbook sheet is still a valid sheet", () => {
    const { xml } = yap([]);
    expect(xml).toContain("<sheetData></sheetData>");
    expect(xml).toContain('<dimension ref="A1:A1"/>');
  });
});
