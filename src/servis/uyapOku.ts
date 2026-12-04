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
  /** Why there is no text: `belge_metinsiz` for a paper with nothing readable (a scan). The kind is never guessed from raw bytes. */
  kod?: "belge_metinsiz";
}

const u16 = (b: Uint8Array, i: number): number => (b[i] ?? 0) | ((b[i + 1] ?? 0) << 8);
const u32 = (b: Uint8Array, i: number): number => (u16(b, i) | (u16(b, i + 2) << 16)) >>> 0;

/** Caps against a hostile paper (audit L-01): the file, one inflated entry, and the number of entries read. */
export const EVRAK_AZAMI = 25 * 1024 * 1024;
export const ACILMIS_AZAMI = 30 * 1024 * 1024;
const GIRDI_AZAMI = 5000;

/** Inflates with a counting reader: the stream is cancelled the moment the output passes the cap (a zip bomb stops here, not in memory). */
async function ac(veri: Uint8Array, bicim: "deflate" | "deflate-raw"): Promise<Uint8Array | null> {
  try {
    const okuyucu = new Blob([new Uint8Array(veri)]).stream().pipeThrough(new DecompressionStream(bicim)).getReader();
    const parcalar: Uint8Array[] = [];
    let toplam = 0;
    for (;;) {
      const { done, value } = await okuyucu.read();
      if (done) break;
      toplam += value.length;
      if (toplam > ACILMIS_AZAMI) {
        await okuyucu.cancel().catch(() => undefined);
        return null;
      }
      parcalar.push(value);
    }
    const cikti = new Uint8Array(toplam);
    let konum = 0;
    for (const p of parcalar) {
      cikti.set(p, konum);
      konum += p.length;
    }
    return cikti;
  } catch {
    return null;
  }
}

/** The names of a zip archive's entries, in the order its directory lists them; empty when it is not a zip. */
export function zipAdlari(b: Uint8Array): string[] {
  let son = -1;
  for (let i = b.length - 22; i >= 0 && i >= b.length - 66_000; i--) {
    if (u32(b, i) === 0x06054b50) {
      son = i;
      break;
    }
  }
  if (son < 0 || u16(b, son + 10) > GIRDI_AZAMI) return [];
  const adlar: string[] = [];
  const coz = new TextDecoder();
  let k = u32(b, son + 16);
  for (let n = 0; n < Math.min(u16(b, son + 10), GIRDI_AZAMI) && k + 46 <= b.length; n++) {
    if (u32(b, k) !== 0x02014b50) return [];
    const adUz = u16(b, k + 28);
    adlar.push(coz.decode(b.subarray(k + 46, k + 46 + adUz)));
    k += 46 + adUz + u16(b, k + 30) + u16(b, k + 32);
  }
  return adlar;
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
  const adet = Math.min(u16(b, son + 10), GIRDI_AZAMI);
  let k = u32(b, son + 16);
  const coz = new TextDecoder();
  for (let n = 0; n < adet && k + 46 <= b.length; n++) {
    if (u32(b, k) !== 0x02014b50) return null;
    const yontem = u16(b, k + 10);
    const boyut = u32(b, k + 20);
    const acilmis = u32(b, k + 24);
    const adUz = u16(b, k + 28);
    const ekUz = u16(b, k + 30);
    const yorumUz = u16(b, k + 32);
    const yerel = u32(b, k + 42);
    if (coz.decode(b.subarray(k + 46, k + 46 + adUz)) === ad) {
      // the table's own claim is checked first; the inflate then enforces the same cap whatever the table says
      if (acilmis > ACILMIS_AZAMI || boyut > b.length) return null;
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
  return (c ? (c[1] ?? "").replaceAll("]]><![CDATA[", "") : xml.replace(/<[^>]+>/g, " ")).replace(/\u0000/g, "").trim();
}

/** The characters of a PDF literal string `( … )`, its escapes read. */
function pdfDizgi(s: string): string {
  return s.replace(/\\([nrtbf()\\]|[0-7]{1,3}|\r?\n)/g, (_, e: string) => {
    if (/^[0-7]+$/.test(e)) return String.fromCharCode(parseInt(e, 8));
    return ({ n: "\n", r: "\r", t: "\t", b: "", f: "", "(": "(", ")": ")", "\\": "\\" } as Record<string, string>)[e] ?? "";
  });
}

/** The bytes of a PDF string are the Turkish single-byte code page (İ = DD, Ş = DE, Ğ = D0, ı = FD, ş = FE, ğ = F0) or UTF-8. */
function kodCoz(s: string): string {
  if (!/[\u0080-\u00ff]/.test(s)) return s;
  const bayt = Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bayt);
  } catch {
    return new TextDecoder("windows-1254").decode(bayt);
  }
}

interface Parca {
  x: number;
  y: number;
  boyut: number;
  metin: string;
}

/** A rough width of a string in the page's units: narrow letters, wide letters, capitals, the rest. */
function genislik(metin: string, boyut: number): number {
  let w = 0;
  for (const h of metin) w += /[iıljtf.,:;'()!|I ]/.test(h) ? 0.28 : /[MWmw]/.test(h) ? 0.85 : /\p{Lu}/u.test(h) ? 0.68 : 0.5;
  return w * boyut;
}

/**
 * A page stream that places its text with `Tm` (the Ministry's printouts put every word, often every letter, on its own):
 * the pieces are put back into lines by their height and into words by the gaps between them. A line that already holds
 * real space characters is not given extra ones.
 */
function konumluMetin(icerik: string): string {
  const parcalar: Parca[] = [];
  let x = 0;
  let y = 0;
  let satirX = 0;
  let satirY = 0;
  let boyut = 10;
  const dizgi = /\((?:\\.|[^\\)])*\)/gs;
  const op = /(\bBT\b|\[(?:[^\]\\]|\\.)*\]\s*TJ|\((?:\\.|[^\\)])*\)\s*(?:Tj|'|")|(?:-?[\d.]+\s+){5}-?[\d.]+\s+Tm|-?[\d.]+\s+-?[\d.]+\s+T[dD]|\/\S+\s+-?[\d.]+\s+Tf|T\*)/gs;
  for (const k of icerik.matchAll(op)) {
    const komut = k[1] ?? "";
    if (komut === "BT") {
      x = y = satirX = satirY = 0;
    } else if (/Tm$/.test(komut)) {
      const n = komut.split(/\s+/).map(Number);
      x = satirX = n[4] ?? 0;
      y = satirY = n[5] ?? 0;
    } else if (/T[dD]$/.test(komut)) {
      const n = komut.split(/\s+/).map(Number);
      x = satirX += n[0] ?? 0;
      y = satirY += n[1] ?? 0;
    } else if (/Tf$/.test(komut)) {
      boyut = Math.abs(Number(komut.split(/\s+/)[1])) || boyut;
    } else if (komut === "T*") {
      y = satirY -= boyut * 1.2;
      x = satirX;
    } else {
      let metin = "";
      for (const d of komut.matchAll(dizgi)) metin += pdfDizgi(d[0].slice(1, -1));
      metin = kodCoz(metin);
      if (metin === "") continue;
      parcalar.push({ x, y, boyut, metin });
      x += genislik(metin, boyut);
    }
  }
  const sirali = [...parcalar].sort((a, b) => b.y - a.y || a.x - b.x);
  const satirlar: Parca[][] = [];
  for (const p of sirali) {
    const son = satirlar[satirlar.length - 1];
    if (son && Math.abs((son[0]?.y ?? 0) - p.y) <= p.boyut * 0.6) son.push(p);
    else satirlar.push([p]);
  }
  return satirlar
    .map((s) => {
      const dizili = [...s].sort((a, b) => a.x - b.x);
      const bosluklu = dizili.some((p) => /^\s+$/.test(p.metin));
      let cikti = "";
      let oncekiSon = 0;
      dizili.forEach((p, i) => {
        if (i > 0 && !bosluklu && p.x - oncekiSon > p.boyut * 0.2 && !/\s$/.test(cikti)) cikti += " ";
        cikti += p.metin;
        oncekiSon = p.x + genislik(p.metin, p.boyut);
      });
      return cikti;
    })
    .join("\n");
}

/** The shown text of one page stream, put back into lines and words by where each piece sits. */
const akisMetni = (icerik: string): string => konumluMetin(icerik) + "\n";

/**
 * A PDF this program made (`pdfYap` on the server): its letters are glyph numbers and each font carries its own letter
 * table, so the text comes back exactly. The page number at the foot is not part of the paper.
 */
async function kcdPdfMetni(ham: string, b: Uint8Array): Promise<string> {
  const akis = async (no: string): Promise<string> => {
    const m = new RegExp(`\\n${no} 0 obj\\n<< /Length (\\d+) /Filter /FlateDecode[^>]*>>\\nstream\\n`).exec(ham);
    if (!m) return "";
    const bas = m.index + m[0].length;
    const veri = await ac(b.subarray(bas, bas + Number(m[1])), "deflate");
    return veri ? new TextDecoder("latin1").decode(veri) : "";
  };
  const nesne = (no: string) => new RegExp(`\\n${no} 0 obj\\n(<<.*>>)\\nendobj`).exec(ham)?.[1] ?? "";
  const harfTablolari = new Map<string, Map<string, string>>();
  const satirlar: string[] = [];
  for (const sayfa of ham.matchAll(/<< \/Type \/Page \/Parent [^\n]*\/Font << ([^>]*) >> >> \/Contents (\d+) 0 R >>/g)) {
    for (const f of (sayfa[1] ?? "").matchAll(/\/(F\d+) (\d+) 0 R/g)) {
      if (harfTablolari.has(f[1]!)) continue;
      const tablo = new Map<string, string>();
      for (const h of (await akis(/\/ToUnicode (\d+) 0 R/.exec(nesne(f[2]!))?.[1] ?? "")).matchAll(/<([0-9A-F]{4})> <((?:[0-9A-F]{4})+)>/g)) {
        tablo.set(h[1]!, String.fromCharCode(...(h[2]!.match(/.{4}/g) ?? []).map((x) => parseInt(x, 16))));
      }
      harfTablolari.set(f[1]!, tablo);
    }
    const parcalar = [...(await akis(sayfa[2]!)).matchAll(/BT \/(F\d+) [\d.]+ Tf ([\d.-]+) ([\d.-]+) Td <([0-9A-F]*)> Tj ET/g)]
      .map((m) => ({ x: Number(m[2]), y: Number(m[3]), metin: (m[4]!.match(/.{4}/g) ?? []).map((g) => harfTablolari.get(m[1]!)?.get(g) ?? "").join("") }))
      .filter((p) => p.y > 40);
    const yukseklik = [...new Set(parcalar.map((p) => p.y))].sort((a, c) => c - a);
    for (const y of yukseklik) satirlar.push(parcalar.filter((p) => p.y === y).sort((a, c) => a.x - c.x).map((p) => p.metin).join("").replace(/ +/g, " ").trim());
  }
  return satirlar.join("\n").trim();
}

/** The text a PDF carries, read from its page streams. A scan or a PDF whose fonts hide the letters gives little or nothing. */
export async function pdfMetni(b: Uint8Array): Promise<string> {
  const ham = new TextDecoder("latin1").decode(b);
  if (ham.includes("/Producer (KCD Hukuk)")) return kcdPdfMetni(ham, b);
  let metin = "";
  for (const m of ham.matchAll(/<<([^]*?)>>\s*stream\r?\n/g)) {
    const bas = (m.index ?? 0) + m[0].length;
    const bitis = ham.indexOf("endstream", bas);
    if (bitis < 0) continue;
    const sozluk = m[1] ?? "";
    if (/\/Subtype\s*\/Image|\/Length1/.test(sozluk)) continue;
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
  if (bayt.length > EVRAK_AZAMI) return { ad, bicim, metin: "" };
  const metin = bicim === "udf" ? await udfMetni(bayt) : bicim === "pdf" ? await pdfMetni(bayt) : "";
  return metin.trim() === "" && bicim !== "diger" ? { ad, bicim, metin: "", kod: "belge_metinsiz" } : { ad, bicim, metin };
}

const MIME: Record<EvrakBicimi, string> = { udf: "application/octet-stream", pdf: "application/pdf", diger: "application/octet-stream" };

/**
 * The paper put into the dosya's Drive folder as a new file. A file is only ever created: nothing in Drive is replaced or
 * removed. No folder: refused before anything is sent.
 */
export async function evrakiDriveKaydet(drive: DrivePlug, m: Magaza, g: { dosya: string; ad: string; bicim: EvrakBicimi; bayt: Uint8Array }): Promise<Sonuc<{ ad: string; driveId: string }>> {
  const ust = belgeKlasoru(m, g.dosya);
  if (!ust) return red("klasor_yok");
  // R-16: a paper over 25 MiB is left with no bytes; an empty file is never created in Drive
  if (g.bayt.length === 0) return red("belge_bos");
  const y = await drive.yukle({ ad: g.ad, ust, bayt: g.bayt, mime: MIME[g.bicim] });
  return y.ok ? tamam({ ad: g.ad, driveId: y.deger.id }) : y;
}
