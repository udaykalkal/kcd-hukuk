import { zipYap } from "./disaAktar";
import { zipAdlari, zipGirdisi } from "./uyapOku";
import { kcdSayaci } from "./wordNumara";

/**
 * A new document made as a copy of the original Word or UDF file (publish 1.3, 1.5): only the asked words change, every
 * format stays. Never carried over: an e-signature, tracked changes (they are accepted), comments, author details and the
 * preview picture. A copy in which an old value still stands is not handed over. Pure: bytes in, bytes out.
 */
export interface Degisiklik {
  eski: string;
  yeni: string;
}
export type KopyaSonucu =
  | { ok: true; veri: Uint8Array; /** How often each change was made. */ sayilar: number[] }
  | { ok: false; neden: "okunamadi" | "kalinti"; kalan?: string[] };

const coz = (v: Uint8Array) => new TextDecoder().decode(v);
const kodla = (s: string) => new TextEncoder().encode(s);
const xac = (s: string) => s.replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d))).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const xkapat = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ---------------------------------------------------------------- UDF: one text, runs that point into it by offset

function udfMetniDegistir(xml: string, degisiklikler: readonly Degisiklik[], sayilar: number[]): string | null {
  const m = /(<content><!\[CDATA\[)([\s\S]*?)(\]\]><\/content>)/.exec(xml);
  if (!m) return null;
  let metin = (m[2] as string).replaceAll("]]><![CDATA[", "");
  let govde = xml.slice(m.index + m[0].length);
  degisiklikler.forEach(({ eski, yeni }, n) => {
    if (!eski || /\n/.test(eski + yeni)) return;
    for (let yer = metin.indexOf(eski); yer >= 0; yer = metin.indexOf(eski, yer + yeni.length)) {
      const son = yer + eski.length;
      const fark = yeni.length - eski.length;
      govde = govde.replace(/<[^<>]*\bstartOffset\s*=[^<>]*>/g, tag => {
        const offset = /\bstartOffset\s*=\s*(["'])(\d+)\1/.exec(tag);
        const len = /\blength\s*=\s*(["'])(\d+)\1/.exec(tag);
        if (!offset || !len) return tag;
        let bas = Number(offset[2]);
        let boy = Number(len[2]);
        const bit = bas + boy;
        if (bit > yer) {
          if (bas >= son) bas += fark;
          // the run the old words start in takes the new ones, in its own look
          else if (bas <= yer) boy = yer - bas + yeni.length + Math.max(0, bit - son);
          else {
            boy = Math.max(0, bit - son);
            bas = yer + yeni.length;
          }
        }
        return tag.replace(offset[0], () => offset[0].replace(/\d+/, String(bas))).replace(len[0], () => len[0].replace(/\d+/, String(boy)));
      });
      metin = metin.slice(0, yer) + yeni + metin.slice(son);
      sayilar[n] = (sayilar[n] ?? 0) + 1;
    }
  });
  return `${xml.slice(0, m.index)}${m[1]}${metin.replaceAll("]]>", "]]]]><![CDATA[>")}${m[3]}${govde}`;
}

// ---------------------------------------------------------------- Word

const METIN_PARCASI = /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/;
const BIRAKILAN = /^(word\/(comments\w*|people)\.xml|docProps\/(custom\.xml|thumbnail\.\w+))$/;

/** Tracked changes accepted, every trace of them and of comments taken out. */
export function wordTemizle(xml: string): string {
  return xml
    .replace(/<w:tr[ >](?:(?!<w:tr[ >])[\s\S])*?<\/w:tr>/g, (tr) => (/<w:trPr>(?:(?!<\/w:trPr>)[\s\S])*<w:del\b/.test(tr) ? "" : tr))
    .replace(/<w:(del|moveFrom)\b[^>]*(?<!\/)>[\s\S]*?<\/w:\1>/g, "")
    .replace(/<w:(\w+Change)\b[^>]*(?<!\/)>[\s\S]*?<\/w:\1>/g, "")
    .replace(/<w:(ins|del|moveFrom|moveTo|cellIns|cellDel|cellMerge|\w+Change|moveFromRangeStart|moveFromRangeEnd|moveToRangeStart|moveToRangeEnd|commentRangeStart|commentRangeEnd|customXml\w*Range\w*)\b[^>]*\/>/g, "")
    .replace(/<\/?w:(ins|moveTo)\b[^>]*>/g, "")
    .replace(/<w:r[ >](?:(?!<\/w:r>)[\s\S])*?<w:commentReference\b[^>]*\/>(?:(?!<\/w:r>)[\s\S])*<\/w:r>/g, "");
}

const T = /<w:t(\s[^>]*)?>([^<]*)<\/w:t>/g;
/** Marks a filled piece for one moment, so its run can be cleared of highlighting. */
const DOLU = 'kcd-dolu="1"';
const KOSU = /<w:r[ >](?:(?!<\/w:r>)[\s\S])*<\/w:r>/g;
const paragrafMetni = (p: string) => [...p.matchAll(T)].map((m) => xac(m[2] as string)).join("");

/** One paragraph's words changed, wherever its runs split them; a filled run loses its "to fill" highlighting. */
function paragrafDegistir(p: string, degisiklikler: readonly Degisiklik[], sayilar: number[], koru = false): string {
  let cikti = p;
  degisiklikler.forEach(({ eski, yeni }, n) => {
    if (!eski) return;
    for (let ara = 0, tur = 0; tur < 200; tur++) {
      const bas = paragrafMetni(cikti).indexOf(eski, ara);
      if (bas < 0) return;
      const son = bas + eski.length;
      let yer = 0;
      let ilk = true;
      cikti = cikti.replace(T, (hepsi, oz: string | undefined, ham: string) => {
        const x = xac(ham);
        const i = yer;
        const j = i + x.length;
        yer = j;
        if (j <= bas || i >= son) return hepsi;
        const eklenen = ilk ? yeni : "";
        ilk = false;
        const ozellik = (oz ?? "").includes("xml:space") ? oz : `${oz ?? ""} xml:space="preserve"`;
        // the lines of the new words become line breaks inside the same run, so they keep its look
        const orta = eklenen.split("\n").map(xkapat).join(`</w:t><w:br/><w:t${ozellik}>`);
        return `<w:t${ozellik} ${koru ? "" : DOLU}>${xkapat(x.slice(0, Math.max(0, bas - i)))}${orta}${xkapat(son < j ? x.slice(son - i) : "")}</w:t>`;
      });
      cikti = cikti.replace(KOSU, (r) => (r.includes(DOLU) ? r.replace(/<w:highlight\b[^>]*\/>/g, "").replaceAll(` ${DOLU}`, "") : r));
      sayilar[n] = (sayilar[n] ?? 0) + 1;
      // a line break is not one of the paragraph's characters
      ara = bas + yeni.replace(/\n/g, "").length;
    }
  });
  return cikti;
}

function wordParcasi(ad: string, xml: string, degisiklikler: readonly Degisiklik[], sayilar: number[]): string {
  if (METIN_PARCASI.test(ad)) return wordTemizle(xml).split("</w:p>").map((p) => paragrafDegistir(p, degisiklikler, sayilar)).join("</w:p>");
  if (ad === "word/settings.xml") return xml.replace(/<w:(trackRevisions|attachedTemplate)\b[^>]*\/>/g, "");
  if (ad.endsWith(".rels")) return xml.replace(/<Relationship\b[^>]*(Target="[^"]*(comments\w*\.xml|people\.xml|custom\.xml|thumbnail\.\w+)"|relationships\/attachedTemplate")[^>]*\/>/g, "");
  if (ad === "[Content_Types].xml") return xml.replace(/<Override\b[^>]*PartName="\/(word\/(comments\w*|people)\.xml|docProps\/custom\.xml)"[^>]*\/>/g, "");
  if (ad === "docProps/core.xml" || ad === "docProps/app.xml") return xml.replace(/<((?:dc:|cp:)?(?:creator|lastModifiedBy|title|subject|keywords|description|Company|Manager))(\s[^>]*)?>[^<]*<\/\1>/g, "<$1$2></$1>");
  return xml;
}

/** The words of a Word file as they stand after its tracked changes are accepted, a line per paragraph. Numbers of the program's own lists are counted back in. */
export async function wordMetni(dosya: Uint8Array): Promise<string> {
  const adlar = zipAdlari(dosya);
  if (!adlar.includes("word/document.xml")) return "";
  const bolumler: string[] = [];
  for (const ad of ["word/document.xml", ...adlar.filter(a => a !== "word/document.xml" && METIN_PARCASI.test(a))]) {
    const veri = await zipGirdisi(dosya, ad);
    if (!veri) return "";
    const numaralar = ad === "word/document.xml" && adlar.includes("word/numbering.xml") ? await zipGirdisi(dosya, "word/numbering.xml") : null;
    const onek = kcdSayaci(numaralar ? coz(numaralar) : "");
    // the page numbers at the foot are fields Word fills in, not words of the paper
    const yazi = wordTemizle(coz(veri).replace(/<w:fldSimple\b[^>]*w:instr="\s*(?:PAGE|NUMPAGES)\b[^"]*"[^>]*>[\s\S]*?<\/w:fldSimple>/g, "")).replace(/<w:br(?:\s+w:type="textWrapping")?\s*\/>/g, "<w:t>\n</w:t>").split("</w:p>").map((p) => { const no = onek(p); const m = paragrafMetni(p); return no && m.trim() ? `${no}\t${m}` : m; }).filter(p => p.trim()).join("\n");
    if (yazi && (ad === "word/document.xml" || /[\p{L}\p{N}]/u.test(yazi))) bolumler.push(ad === "word/document.xml" ? yazi : "[" + ad + "]\n" + yazi);
  }
  return bolumler.join("\n");
}

const ALAN = /\{\{([^{}\n]{1,80})\}\}/g;

/** The fields a model marks as `{{name}}`, each once, in the order they stand; empty when it marks none or cannot be read. */
export async function asilAlanlar(dosya: Uint8Array, tur: "docx" | "udf"): Promise<string[]> {
  const adlar = zipAdlari(dosya).filter((ad) => (tur === "udf" ? ad === "content.xml" : METIN_PARCASI.test(ad)));
  const bulunan: string[] = [];
  for (const ad of adlar) {
    const veri = await zipGirdisi(dosya, ad);
    if (!veri) continue;
    const x = coz(veri);
    const yazi = tur === "udf" ? (/<content><!\[CDATA\[([\s\S]*?)\]\]><\/content>/.exec(x)?.[1] ?? "") : wordTemizle(x).split("</w:p>").map(paragrafMetni).join("\n");
    for (const m of yazi.matchAll(ALAN)) if (!bulunan.includes(m[1] as string)) bulunan.push(m[1] as string);
  }
  return bulunan;
}

export async function asilKopya(dosya: Uint8Array, tur: "docx" | "udf", degisiklikler: readonly Degisiklik[]): Promise<KopyaSonucu> {
  const adlar = zipAdlari(dosya);
  if (!adlar.includes(tur === "udf" ? "content.xml" : "word/document.xml")) return { ok: false, neden: "okunamadi" };
  const sayilar = degisiklikler.map(() => 0);
  const parcalar: [string, Uint8Array][] = [];
  for (const ad of adlar) {
    if (tur === "udf" ? ad === "sign.sgn" : BIRAKILAN.test(ad)) continue;
    const veri = await zipGirdisi(dosya, ad);
    if (!veri) return { ok: false, neden: "okunamadi" };
    if (tur === "udf" && ad === "content.xml") {
      const x = udfMetniDegistir(coz(veri), degisiklikler, sayilar);
      if (x === null) return { ok: false, neden: "okunamadi" };
      parcalar.push([ad, kodla(x)]);
    } else if (tur === "docx" && /\.(xml|rels)$/.test(ad)) parcalar.push([ad, kodla(wordParcasi(ad, coz(veri), degisiklikler, sayilar))]);
    else parcalar.push([ad, veri]);
  }
  // the whole copy is searched for the old values, in the raw parts and in the words as a reader sees them
  const gorunen = parcalar.filter(([ad]) => /\.(xml|rels)$/.test(ad)).map(([, v]) => coz(v)).flatMap((x) => [xac(x), ...x.split("</w:p>").map(paragrafMetni)]);
  const kalan = degisiklikler.filter((d) => d.eski && !d.yeni.includes(d.eski) && gorunen.some((x) => x.includes(d.eski))).map((d) => d.eski);
  if (kalan.length) return { ok: false, neden: "kalinti", kalan };
  return { ok: true, veri: zipYap(parcalar), sayilar };
}

/** Fill only explicit slots of an unsigned native master. Keep static package parts byte-for-byte. */
export function korunanParca(ad: string, xml: string, d: Degisiklik[], adet: number[], udf:boolean): string {
  if (udf) {
    if (ad !== "content.xml") return xml;
    if ([...xml.matchAll(/<[^<>]*\bstartOffset\s*=[^<>]*>/g)].some(m => !/\bstartOffset\s*=\s*(["'])\d+\1/.test(m[0]) || !/\blength\s*=\s*(["'])\d+\1/.test(m[0]))) throw new Error("UDF metin konumları bu biçimde desteklenmiyor.");
    const sonuc = udfMetniDegistir(xml,d,adet);
    if (sonuc === null) throw new Error("UDF içeriği okunamadı.");
    return sonuc;
  }
  if (!METIN_PARCASI.test(ad)) return xml;
  return xml.split("</w:p>").map(p => paragrafDegistir(p,d,adet,true)).join("</w:p>");
}
