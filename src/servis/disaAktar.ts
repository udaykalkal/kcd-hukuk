import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { listeIsaretleri, type Hiza, type Parca } from "../alan/belge/bicim";
import { etkinRoller, ROL_HIZASI, type Paragraf, type Rol } from "../alan/belge/rol";
import type { PdfSatiri } from "../google/aktarici";

export type Bicim = "docx" | "udf" | "pdf";

/** The office's letterhead: the line the büro profile gives. A missing profile draws none. */
export interface Antet {
  tamAd?: string;
  vekil?: string;
  antet?: string;
}

const kodla = (s: string): Uint8Array => new TextEncoder().encode(s);

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (const x of b) c = (CRC[(c ^ x) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A zip with every file stored (no compression): what a .docx and a .udf are wrapped in. */
export function zipYap(dosyalar: readonly (readonly [string, Uint8Array])[]): Uint8Array {
  const parcalar: Uint8Array[] = [];
  const merkez: Uint8Array[] = [];
  let yer = 0;
  const u16 = (v: number) => [v & 0xff, (v >>> 8) & 0xff];
  const u32 = (v: number) => [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];
  for (const [ad, veri] of dosyalar) {
    const adB = kodla(ad);
    const crc = crc32(veri);
    // 1980-01-01 00:00 in DOS time: the archive carries no clock
    const ortak = [...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(veri.length), ...u32(veri.length), ...u16(adB.length), ...u16(0)];
    const yerel = Uint8Array.from([0x50, 0x4b, 0x03, 0x04, ...ortak]);
    parcalar.push(yerel, adB, veri);
    merkez.push(Uint8Array.from([0x50, 0x4b, 0x01, 0x02, ...u16(20), ...ortak, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(yer)]), adB);
    yer += yerel.length + adB.length + veri.length;
  }
  const merkezBoyut = merkez.reduce((s, x) => s + x.length, 0);
  const son = Uint8Array.from([0x50, 0x4b, 0x05, 0x06, ...u16(0), ...u16(0), ...u16(dosyalar.length), ...u16(dosyalar.length), ...u32(merkezBoyut), ...u32(yer), ...u16(0)]);
  const hepsi = [...parcalar, ...merkez, son];
  const cikti = new Uint8Array(hepsi.reduce((s, x) => s + x.length, 0));
  let i = 0;
  for (const x of hepsi) {
    cikti.set(x, i);
    i += x.length;
  }
  return cikti;
}

const xesc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tw = (cm: number): number => Math.round((cm / 2.54) * 1440);

interface Biçim {
  hiza: "left" | "center" | "right" | "both";
  kalin: boolean;
  sol: number;
  asili: number;
  once: number;
  sonra: number;
}

const HIZA_YAZI: Record<Hiza, Biçim["hiza"]> = { sol: "left", orta: "center", sag: "right", iki: "both" };

/** The look of each role: one layout for Word and UDF (margins 2,5 cm left and 2 cm elsewhere, Times New Roman 12). */
const ROL_BICIMI: Record<Rol, Biçim> = {
  baslik: { hiza: HIZA_YAZI[ROL_HIZASI.baslik], kalin: true, sol: 0, asili: 0, once: 0, sonra: 12 },
  tarih: { hiza: HIZA_YAZI[ROL_HIZASI.tarih], kalin: false, sol: 0, asili: 0, once: 0, sonra: 12 },
  taraf: { hiza: HIZA_YAZI[ROL_HIZASI.taraf], kalin: false, sol: 0, asili: 0, once: 0, sonra: 3 },
  bolum: { hiza: HIZA_YAZI[ROL_HIZASI.bolum], kalin: true, sol: 0, asili: 0, once: 12, sonra: 6 },
  govde: { hiza: HIZA_YAZI[ROL_HIZASI.govde], kalin: false, sol: 0, asili: 0, once: 0, sonra: 6 },
  madde: { hiza: HIZA_YAZI[ROL_HIZASI.madde], kalin: false, sol: 1, asili: 1, once: 0, sonra: 3 },
  ek: { hiza: HIZA_YAZI[ROL_HIZASI.ek], kalin: false, sol: 1, asili: 0.5, once: 0, sonra: 2 },
  imza: { hiza: HIZA_YAZI[ROL_HIZASI.imza], kalin: false, sol: 0, asili: 0, once: 0, sonra: 0 },
  bos: { hiza: HIZA_YAZI[ROL_HIZASI.bos], kalin: false, sol: 0, asili: 0, once: 0, sonra: 0 },
};

function antetSatirlari(a: Antet | undefined): Paragraf[] {
  if (!a) return [];
  return [a.tamAd, a.vekil, a.antet].filter((x): x is string => !!x && x.trim() !== "").map((metin) => ({ metin }));
}

interface Satir {
  metin: string;
  rol: Rol;
  antet: boolean;
  hiza?: Hiza;
  girinti: number;
  /** The list prefix ("•" or "1."), "" outside a list. */
  no: string;
  parcalar?: Parca[];
}

/** The role comes from the lawyer's own choice of style when there is one, else from the text (as it always did). */
function satirlar(paragraflar: readonly Paragraf[], antet?: Antet): Satir[] {
  const ust = antetSatirlari(antet);
  const roller = etkinRoller(paragraflar);
  const isaret = listeIsaretleri(paragraflar);
  return [
    ...ust.map((p) => ({ metin: p.metin, rol: "baslik" as Rol, antet: true, girinti: 0, no: "" })),
    ...paragraflar.map((p, i): Satir => ({
      metin: p.metin,
      rol: roller[i] ?? "govde",
      antet: false,
      girinti: p.girinti ?? 0,
      no: isaret[i] ?? "",
      ...(p.hiza ? { hiza: p.hiza } : {}),
      ...(p.parcalar ? { parcalar: p.parcalar } : {}),
    })),
  ];
}

/** The role's look with the paragraph's own alignment, indent and list on top (a list hangs its prefix 0,6 cm left of the text). */
function duzen(s: Satir): Biçim {
  const b = ROL_BICIMI[s.rol];
  const liste = s.no !== "";
  return { ...b, hiza: s.hiza ? HIZA_YAZI[s.hiza] : b.hiza, sol: b.sol + s.girinti + (liste ? 1 : 0), asili: liste ? 0.6 : b.asili };
}

const BASLIK = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

/**
 * Word's own lists. All bullets share one list. A numbered list is its own list while Word's counting gives the numbers the
 * paper shows (`listeIsaretleri`); where it would not (a new block, a restart after a bullet) a new list starts at the right
 * number. The lists are named "KCD": the program's two readers of Word files count them back into the text.
 */
function numaralama(sat: readonly Satir[]): { kimlik: (number | null)[]; seviye: number[]; xml: string } {
  const MADDE = 1;
  const listeler: number[][] = [];
  let acik: { kimlik: number; bas: number[]; sonraki: number[] } | null = null;
  const seviye = sat.map((s) => Math.min(Math.max(s.girinti, 0), 3));
  const kimlik = sat.map((s, i): number | null => {
    if (s.no === "") {
      if (!s.antet) acik = null;
      return null;
    }
    if (s.no === "•") return MADDE;
    const g = seviye[i]!;
    const sayi = Number.parseInt(s.no, 10);
    if (!acik || acik.sonraki[g] !== sayi) {
      const bas = [1, 1, 1, 1];
      bas[g] = sayi;
      listeler.push(bas);
      acik = { kimlik: MADDE + listeler.length, bas, sonraki: [...bas] };
    }
    acik.sonraki[g] = sayi + 1;
    for (let k = g + 1; k < 4; k++) acik.sonraki[k] = acik.bas[k]!;
    return acik.kimlik;
  });
  const duzeyler = (f: (l: number) => string) => [0, 1, 2, 3].map((l) => `<w:lvl w:ilvl="${l}">${f(l)}<w:lvlJc w:val="left"/></w:lvl>`).join("");
  const soyut = (no: number, ic: string) => `<w:abstractNum w:abstractNumId="${no}"><w:multiLevelType w:val="multilevel"/><w:name w:val="KCD"/>${ic}</w:abstractNum>`;
  const hepsi = [
    soyut(0, duzeyler(() => '<w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/>')),
    ...listeler.map((bas, n) => soyut(n + 1, duzeyler((l) => `<w:start w:val="${bas[l]}"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%${l + 1}."/>`))),
  ];
  const numaralar = hepsi.map((_, n) => `<w:num w:numId="${n + 1}"><w:abstractNumId w:val="${n}"/></w:num>`);
  return { kimlik, seviye, xml: kimlik.some((k) => k !== null) ? `${BASLIK}<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${hepsi.join("")}${numaralar.join("")}</w:numbering>` : "" };
}

function docx(paragraflar: readonly Paragraf[], antet?: Antet): Uint8Array {
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const R = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const sat = satirlar(paragraflar, antet);
  const liste = numaralama(sat);
  const govde = sat
    .map((s, sira) => {
      const { metin } = s;
      const b = duzen(s);
      const ind = b.sol || b.asili ? `<w:ind w:left="${tw(b.sol)}"${b.asili ? ` w:hanging="${tw(b.asili)}"` : ""}/>` : "";
      const bicimi = (k: boolean, i: boolean, a: boolean) => `<w:rPr>${k ? "<w:b/>" : ""}${i ? "<w:i/>" : ""}${a ? '<w:u w:val="single"/>' : ""}</w:rPr>`;
      const yazi = (m: string) => m.split("\t").map((x) => `<w:t xml:space="preserve">${xesc(x)}</w:t>`).join("<w:tab/>");
      const no = liste.kimlik[sira];
      const numPr = no === null || no === undefined ? "" : `<w:numPr><w:ilvl w:val="${liste.seviye[sira]}"/><w:numId w:val="${no}"/></w:numPr>`;
      // the paragraph's own mark carries the look of the number Word draws
      const isaretBicimi = numPr && b.kalin ? "<w:rPr><w:b/></w:rPr>" : "";
      const parcalar = s.parcalar ?? [{ metin }];
      const icerik = metin === "" ? "" : parcalar.map((x) => `<w:r>${bicimi(b.kalin || x.k === true, x.i === true, x.a === true)}${yazi(x.metin)}</w:r>`).join("");
      return `<w:p><w:pPr>${numPr}<w:spacing w:before="${b.once * 20}" w:after="${b.sonra * 20}" w:line="276" w:lineRule="auto"/>${ind}<w:jc w:val="${b.hiza}"/>${isaretBicimi}</w:pPr>${icerik}</w:p>`;
    })
    .join("");
  const belge = `${BASLIK}<w:document ${W} ${R}><w:body>${govde}<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${tw(2)}" w:right="${tw(2)}" w:bottom="${tw(2)}" w:left="${tw(2.5)}" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const stiller = `${BASLIK}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="tr-TR"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`;
  const icerik = `${BASLIK}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>${liste.xml ? '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>' : ""}</Types>`;
  const ana = `${BASLIK}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  const belgeIliski = `${BASLIK}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${liste.xml ? '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>' : ""}</Relationships>`;
  // "page / pages" at the foot of every page; Word fills the two fields in
  const boy = '<w:rPr><w:sz w:val="20"/></w:rPr>';
  const altBilgi = `${BASLIK}<w:ftr ${W}><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:fldSimple w:instr=" PAGE "><w:r>${boy}<w:t>1</w:t></w:r></w:fldSimple><w:r>${boy}<w:t xml:space="preserve"> / </w:t></w:r><w:fldSimple w:instr=" NUMPAGES "><w:r>${boy}<w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>`;
  return zipYap([
    ["[Content_Types].xml", kodla(icerik)],
    ["_rels/.rels", kodla(ana)],
    ["word/document.xml", kodla(belge)],
    ["word/_rels/document.xml.rels", kodla(belgeIliski)],
    ["word/styles.xml", kodla(stiller)],
    ["word/footer1.xml", kodla(altBilgi)],
    ...(liste.xml ? [["word/numbering.xml", kodla(liste.xml)] as const] : []),
  ]);
}

const HIZA_UDF: Record<Biçim["hiza"], string> = { left: "0", center: "1", right: "2", both: "3" };

/**
 * The UYAP document container: a zip with `content.xml` (the whole text once, then one paragraph element per line that
 * points into it by offset and length). The element names follow what the editor writes; this file has not been opened
 * in the UYAP editor yet (owner-side check).
 */
function udf(paragraflar: readonly Paragraf[], antet?: Antet): Uint8Array {
  const sat = satirlar(paragraflar, antet);
  let metin = "";
  const parca = (yer: number, uzun: number, k: boolean, i: boolean, a: boolean) =>
    `<content${k ? ' bold="true"' : ""}${i ? ' italic="true"' : ""}${a ? ' underline="true"' : ""} family="Times New Roman" size="12" startOffset="${yer}" length="${uzun}" />`;
  const ogeler = sat.map((s) => {
    const { metin: m } = s;
    const b = duzen(s);
    const basla = metin.length;
    // a list prefix is literal text with a tab after it
    const onek = s.no === "" ? "" : `${s.no}\t`;
    metin += `${onek}${m}\n`;
    const parcalar = s.parcalar ?? [{ metin: m }];
    let yer = basla + onek.length;
    const icerik =
      onek === "" && m === ""
        ? ""
        : (onek === "" ? "" : parca(basla, onek.length, b.kalin, false, false)) +
          (m === "" ? "" : parcalar.map((x) => {
            const e = parca(yer, x.metin.length, b.kalin || x.k === true, x.i === true, x.a === true);
            yer += x.metin.length;
            return e;
          }).join(""));
    return `<paragraph Alignment="${HIZA_UDF[b.hiza]}" LeftIndent="${(b.sol * 28.35).toFixed(1)}" FirstLineIndent="${(-b.asili * 28.35).toFixed(1)}" SpaceBefore="${b.once}" SpaceAfter="${b.sonra}" LineSpacing="0.2">${icerik || `<content startOffset="${basla}" length="0" />`}</paragraph>`;
  });
  const xml = `${BASLIK}<template format_id="1.8"><content><![CDATA[${metin.replace(/]]>/g, "]]]]><![CDATA[>")}]]></content><properties><pageFormat mediaSizeName="1" leftMargin="70.9" rightMargin="56.7" topMargin="56.7" bottomMargin="56.7" paperOrientation="1" headerFOffset="20.0" footerFOffset="20.0" /></properties><elements resolver="hvl-default">${ogeler.join("")}</elements></template>`;
  return zipYap([["content.xml", kodla(xml)]]);
}

/** The paper as the server's PDF writer takes it: the same paragraphs and the same looks as the Word file. */
export function pdfSatirlari(paragraflar: readonly Paragraf[], antet?: Antet): PdfSatiri[] {
  return satirlar(paragraflar, antet).map((s) => {
    const b = duzen(s);
    const parcalar = s.metin === "" ? [] : (s.parcalar ?? [{ metin: s.metin }]).map((x) => ({ metin: x.metin, ...(x.k ? { k: true } : {}), ...(x.i ? { i: true } : {}), ...(x.a ? { a: true } : {}) }));
    return { parcalar, hiza: b.hiza, ...(b.kalin ? { kalin: true } : {}), sol: b.sol, asili: b.asili, once: b.once, sonra: b.sonra, ...(s.no ? { no: s.no } : {}), ...(s.rol === "baslik" || s.rol === "bolum" ? { birlikte: true } : {}) };
  });
}

/** The bytes of a Word or UYAP file. A PDF is made by the office's server (`pdfSatirlari`), not here. */
export function disaAktar(paragraflar: readonly Paragraf[], bicim: Bicim, antet?: Antet): Sonuc<Uint8Array> {
  if (bicim === "docx") return tamam(docx(paragraflar, antet));
  if (bicim === "udf") return tamam(udf(paragraflar, antet));
  return red("bicim_yok", { bicim });
}
