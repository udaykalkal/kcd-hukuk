import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { DrivePlug } from "../google/drive";
import type { Magaza } from "../oturum/baglan";
import { belgeKlasoru } from "./belgeDrive";

/**
 * Reading a paper the lawyer downloaded from UYAP, on this device (UYAP level 1). A `.udf` is a zip whose `content.xml` holds
 * the text in a CDATA block; a PDF made by UYAP carries its text in compressed page streams. A scan has no text: the
 * screen then says "Okunamadı" and the fields are filled by hand. Nothing is sent anywhere and nothing is kept.
 */

export type EvrakBicimi = "udf" | "pdf" | "diger";

export interface OkunanEvrak {
  ad: string;
  bicim: EvrakBicimi;
  /** The readable text; empty when there is none. */
  metin: string;
}

const u16 = (b: Uint8Array, i: number): number => (b[i] ?? 0) | ((b[i + 1] ?? 0) << 8);
const u32 = (b: Uint8Array, i: number): number => (u16(b, i) | (u16(b, i + 2) << 16)) >>> 0;

async function ac(veri: Uint8Array, bicim: "deflate" | "deflate-raw"): Promise<Uint8Array | null> {
  try {
    const akis = new Blob([new Uint8Array(veri)]).stream().pipeThrough(new DecompressionStream(bicim));
    return new Uint8Array(await new Response(akis).arrayBuffer());
  } catch {
    return null;
  }
}

/** One named entry of a zip archive, or null. Stored and deflated entries only (what UYAP writes). */
export async function zipGirdisi(b: Uint8Array, ad: string): Promise<Uint8Array | null> {
  let son = -1;
  for (let i = b.length - 22; i >= 0 && i >= b.length - 66_000; i--) {
    if (u32(b, i) === 0x06054b50) {
      son = i;
      break;
    }
  }
  if (son < 0) return null;
  const adet = u16(b, son + 10);
  let k = u32(b, son + 16);
  const coz = new TextDecoder();
  for (let n = 0; n < adet && k + 46 <= b.length; n++) {
    if (u32(b, k) !== 0x02014b50) return null;
    const yontem = u16(b, k + 10);
    const boyut = u32(b, k + 20);
    const adUz = u16(b, k + 28);
    const ekUz = u16(b, k + 30);
    const yorumUz = u16(b, k + 32);
    const yerel = u32(b, k + 42);
    if (coz.decode(b.subarray(k + 46, k + 46 + adUz)) === ad) {
      const bas = yerel + 30 + u16(b, yerel + 26) + u16(b, yerel + 28);
      const veri = b.subarray(bas, bas + boyut);
      if (yontem === 0) return new Uint8Array(veri);
      return yontem === 8 ? ac(veri, "deflate-raw") : null;
    }
    k += 46 + adUz + ekUz + yorumUz;
  }
  return null;
}

/** The text of a UYAP document (.udf): the CDATA block of its content.xml. */
export async function udfMetni(b: Uint8Array): Promise<string> {
  const x = await zipGirdisi(b, "content.xml");
  if (!x) return "";
  const xml = new TextDecoder().decode(x);
  const c = /<content>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/content>/.exec(xml);
  return (c ? (c[1] ?? "") : xml.replace(/<[^>]+>/g, " ")).replace(/\u0000/g, "").trim();
}

/** The characters of a PDF literal string `( … )`, its escapes read. */
function pdfDizgi(s: string): string {
  return s.replace(/\\([nrtbf()\\]|[0-7]{1,3}|\r?\n)/g, (_, e: string) => {
    if (/^[0-7]+$/.test(e)) return String.fromCharCode(parseInt(e, 8));
    return ({ n: "\n", r: "\r", t: "\t", b: "", f: "", "(": "(", ")": ")", "\\": "\\" } as Record<string, string>)[e] ?? "";
  });
}

/** The shown text of one page stream: the strings of Tj, TJ, ' and ", a new line at every line move. */
function akisMetni(icerik: string): string {
  let cikti = "";
  const dizgi = /\((?:\\.|[^\\)])*\)/gs;
  for (const parca of icerik.matchAll(/BT([\s\S]*?)ET/g)) {
    const blok = parca[1] ?? "";
    for (const k of blok.matchAll(/(\[(?:[^\]\\]|\\.)*\]\s*TJ|\((?:\\.|[^\\)])*\)\s*(?:Tj|'|")|T\*|-?[\d.]+\s+-?[\d.]+\s+T[dD])/gs)) {
      const komut = k[1] ?? "";
      if (/^(T\*|-?[\d.]+\s+-?[\d.]+\s+T[dD])$/.test(komut)) {
        cikti += "\n";
        continue;
      }
      for (const d of komut.matchAll(dizgi)) cikti += pdfDizgi(d[0].slice(1, -1));
    }
    cikti += "\n";
  }
  return cikti;
}

/** The text a PDF carries, read from its page streams. A scan or a PDF whose fonts hide the letters gives little or nothing. */
export async function pdfMetni(b: Uint8Array): Promise<string> {
  const ham = new TextDecoder("latin1").decode(b);
  let metin = "";
  for (const m of ham.matchAll(/<<([^]*?)>>\s*stream\r?\n/g)) {
    const bas = (m.index ?? 0) + m[0].length;
    const bitis = ham.indexOf("endstream", bas);
    if (bitis < 0) continue;
    const sozluk = m[1] ?? "";
    if (/\/Subtype\s*\/Image|\/Type\s*\/XObject|\/Length1/.test(sozluk)) continue;
    // the stated length when it is a plain number; else up to "endstream" without the line end before it
    const uz = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(sozluk);
    let son = uz && bas + Number(uz[1]) <= bitis ? bas + Number(uz[1]) : bitis;
    while (son > bas && (b[son - 1] === 0x0a || b[son - 1] === 0x0d) && !uz) son--;
    let veri: Uint8Array | null = b.subarray(bas, son);
    if (/\/FlateDecode/.test(sozluk)) veri = await ac(veri, "deflate");
    else if (/\/Filter/.test(sozluk)) veri = null;
    if (!veri) continue;
    metin += akisMetni(new TextDecoder("latin1").decode(veri));
  }
  return metin.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

/** What kind of file the lawyer dropped: by its first bytes, then by its name. */
export function bicimBul(ad: string, b: Uint8Array): EvrakBicimi {
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return "pdf";
  if (b[0] === 0x50 && b[1] === 0x4b) return "udf";
  if (/\.udf$/i.test(ad)) return "udf";
  if (/\.pdf$/i.test(ad)) return "pdf";
  return "diger";
}

/** The text of one dropped file. A file that is neither UDF nor PDF, or cannot be opened, gives empty text. */
export async function evrakOku(ad: string, bayt: Uint8Array): Promise<OkunanEvrak> {
  const bicim = bicimBul(ad, bayt);
  const metin = bicim === "udf" ? await udfMetni(bayt) : bicim === "pdf" ? await pdfMetni(bayt) : "";
  return { ad, bicim, metin };
}

const MIME: Record<EvrakBicimi, string> = { udf: "application/octet-stream", pdf: "application/pdf", diger: "application/octet-stream" };

/**
 * The paper put into the dosya's Drive folder as a new file. A file is only ever created: nothing in Drive is replaced or
 * removed. No folder: refused before anything is sent.
 */
export async function evrakiDriveKaydet(drive: DrivePlug, m: Magaza, g: { dosya: string; ad: string; bicim: EvrakBicimi; bayt: Uint8Array }): Promise<Sonuc<{ ad: string; driveId: string }>> {
  const ust = belgeKlasoru(m, g.dosya);
  if (!ust) return red("klasor_yok");
  const y = await drive.yukle({ ad: g.ad, ust, bayt: g.bayt, mime: MIME[g.bicim] });
  return y.ok ? tamam({ ad: g.ad, driveId: y.deger.id }) : y;
}
