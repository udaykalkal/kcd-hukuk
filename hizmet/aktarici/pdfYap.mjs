/**
 * A real PDF of a paper, made here on the office's own server (2.26): no outside service, no new package. The page sends
 * the lines already laid out in the program's one table of looks (alignment, indents, spacing, list prefix); here they are
 * broken into lines and pages and set in Source Serif 4 (SIL Open Font License, files in `yazi/`), embedded in the file.
 * The text stays searchable and copyable (every glyph carries its letter, spaces included). A letter the fonts do not have
 * refuses the whole file: a paper with a silently changed name would be worse than no PDF.
 */
import { readFileSync } from "node:fs";
import { deflateSync, inflateSync } from "node:zlib";

const A4 = { en: 595.28, boy: 841.89 };
const CM = 72 / 2.54;
/** The margins of the Word file: 2,5 cm left, 2 cm elsewhere. */
const KENAR = { sol: 2.5 * CM, sag: 2 * CM, ust: 2 * CM, alt: 2 * CM };
const BOY = 12;
const SATIR_BOYU = 15.6;
const SEKME = 1.25 * CM;
const ALT_BOY = 10;
/** The report's colours (the same as the printed case report): grey text, gold marks, and the pale box with its gold edge. */
const TONLAR = { gri: "0.333 0.333 0.353", vurgu: "0.549 0.518 0.376" };
const CIZGI_TONU = "0.749 0.722 0.580";
const ZEMIN_TONU = "0.965 0.957 0.925";

export const PDF_SATIR_AZAMI = 6000;
export const PDF_HARF_AZAMI = 600_000;

const BICIMLER = ["400-normal", "400-italic", "700-normal", "700-italic"];
const KUMELER = ["latin", "latin-ext"];

/** The sfnt (TrueType) file inside a WOFF 1 file. */
function woffAc(woff) {
  if (woff.toString("latin1", 0, 4) !== "wOFF") throw new Error("yazi dosyasi woff degil");
  const adet = woff.readUInt16BE(12);
  const tablolar = Array.from({ length: adet }, (_, i) => {
    const k = 44 + 20 * i;
    const [yer, sikisik, uzun, toplam] = [woff.readUInt32BE(k + 4), woff.readUInt32BE(k + 8), woff.readUInt32BE(k + 12), woff.readUInt32BE(k + 16)];
    const ham = woff.subarray(yer, yer + sikisik);
    return { ad: woff.toString("latin1", k, k + 4), toplam, veri: sikisik < uzun ? inflateSync(ham) : Buffer.from(ham) };
  }).sort((a, b) => (a.ad < b.ad ? -1 : 1));
  const us = Math.floor(Math.log2(adet));
  const bas = Buffer.alloc(12 + 16 * adet);
  woff.copy(bas, 0, 4, 8);
  bas.writeUInt16BE(adet, 4);
  bas.writeUInt16BE(16 << us, 6);
  bas.writeUInt16BE(us, 8);
  bas.writeUInt16BE(adet * 16 - (16 << us), 10);
  let yer = bas.length;
  const govde = [];
  tablolar.forEach((t, i) => {
    const k = 12 + 16 * i;
    bas.write(t.ad, k, "latin1");
    bas.writeUInt32BE(t.toplam, k + 4);
    bas.writeUInt32BE(yer, k + 8);
    bas.writeUInt32BE(t.veri.length, k + 12);
    const dolgu = Buffer.alloc((4 - (t.veri.length % 4)) % 4);
    govde.push(t.veri, dolgu);
    yer += t.veri.length + dolgu.length;
  });
  return { sfnt: Buffer.concat([bas, ...govde]), tablo: new Map(tablolar.map((t) => [t.ad, t.veri])) };
}

/** Which glyph draws each letter (cmap formats 4 and 12). */
function harfHaritasi(cmap) {
  const harita = new Map();
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const alt = cmap.readUInt32BE(4 + 8 * i + 4);
    const tur = cmap.readUInt16BE(alt);
    if (tur === 4) {
      const parca = cmap.readUInt16BE(alt + 6) / 2;
      const sonlar = alt + 14, baslar = sonlar + 2 * parca + 2, farklar = baslar + 2 * parca, yerler = farklar + 2 * parca;
      for (let p = 0; p < parca; p++) {
        const son = cmap.readUInt16BE(sonlar + 2 * p), bas = cmap.readUInt16BE(baslar + 2 * p), fark = cmap.readUInt16BE(farklar + 2 * p), yer = cmap.readUInt16BE(yerler + 2 * p);
        for (let c = bas; c <= son && c !== 0xffff; c++) {
          let g = (c + fark) & 0xffff;
          if (yer) { g = cmap.readUInt16BE(yerler + 2 * p + yer + 2 * (c - bas)); if (g) g = (g + fark) & 0xffff; }
          if (g) harita.set(c, g);
        }
      }
    } else if (tur === 12) {
      for (let p = 0; p < cmap.readUInt32BE(alt + 12); p++) {
        const k = alt + 16 + 12 * p;
        const bas = cmap.readUInt32BE(k), son = cmap.readUInt32BE(k + 4), g = cmap.readUInt32BE(k + 8);
        for (let c = bas; c <= son; c++) harita.set(c, g + c - bas);
      }
    }
  }
  return harita;
}

function yaziOku(bicim, kume) {
  const { sfnt, tablo } = woffAc(readFileSync(new URL(`./yazi/source-serif-4-${kume}-${bicim}.woff`, import.meta.url)));
  const head = tablo.get("head"), hhea = tablo.get("hhea"), hmtx = tablo.get("hmtx");
  const birim = head.readUInt16BE(18);
  const olcu = (v) => Math.round((v * 1000) / birim);
  const adet = hhea.readUInt16BE(34);
  return {
    ad: `SourceSerif4-${bicim}-${kume}`.replace(/[^A-Za-z0-9-]/g, ""),
    sfnt,
    harita: harfHaritasi(tablo.get("cmap")),
    genislik: (g) => olcu(hmtx.readUInt16BE(4 * Math.min(g, adet - 1))),
    kutu: [36, 38, 40, 42].map((k) => olcu(head.readInt16BE(k))),
    yukari: olcu(hhea.readInt16BE(4)),
    asagi: olcu(hhea.readInt16BE(6)),
    egik: bicim.endsWith("italic"),
  };
}

let yazilar = null;
const yazilariAl = () => (yazilar ??= BICIMLER.map((b) => KUMELER.map((k) => yaziOku(b, k))));

/** The glyph of one letter in the wanted look: the font that has it, else null. */
function glif(bicim, kod) {
  for (const y of yazilariAl()[bicim]) {
    const g = y.harita.get(kod);
    if (g) return { y, g, kod };
  }
  return null;
}

/** What a letter the fonts lack is written as, when that loses nothing a reader needs. */
const KARSILIK = new Map([
  ...[0x00ad, 0x0307, 0x200b, 0x200c, 0x200d, 0x200e, 0x200f, 0x2060, 0xfeff].map((k) => [k, ""]),
  ...[0x00a0, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200a, 0x202f, 0x205f].map((k) => [k, " "]),
  [0x2010, "-"], [0x2011, "-"], [0x2012, "–"], [0x2015, "—"],
  [0x2610, "[ ]"], [0x2611, "[x]"], [0x2612, "[x]"], [0x2192, "->"], [0x2190, "<-"], [0x2264, "<="], [0x2265, ">="],
  [0x25aa, "•"], [0x25cf, "•"], [0x25e6, "•"], [0x2043, "-"], [0x2219, "•"], [0xf0b7, "•"],
]);

/** The glyphs of a piece of text. `eksik` collects the letters that can not be written at all. */
function harfler(metin, bicim, alti, boy, eksik, aralik = 0) {
  const cikti = [];
  for (const c of metin.normalize("NFC")) {
    const kod = c.codePointAt(0);
    // marks that are never drawn (a soft hyphen would otherwise print as a hyphen)
    if (KARSILIK.get(kod) === "") continue;
    const dogrudan = kod === 0x00a0 ? glif(bicim, 0x20) : glif(bicim, kod);
    const liste = dogrudan ? [dogrudan] : KARSILIK.has(kod) ? Array.from(KARSILIK.get(kod), (x) => glif(bicim, x.codePointAt(0))) : [null];
    for (const h of liste) {
      if (!h) { eksik?.add(c); continue; }
      cikti.push({ ...h, alti, boy, aralik, en: (h.y.genislik(h.g) * boy) / 1000 + aralik });
    }
  }
  return cikti;
}

/** Words, spaces, tabs and forced breaks of one paragraph, each with the glyphs that draw it. */
function sozler(satir, eksik) {
  const cikti = [];
  let soz = null;
  const bitir = () => { if (soz) cikti.push(soz); soz = null; };
  for (const p of satir.parcalar) {
    const bicim = (p.k || satir.kalin ? 2 : 0) + (p.i ? 1 : 0);
    for (const x of String(p.metin).replace(/\r\n?|[\u2028\u2029]/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").split(/( +|\t|\n)/)) { // yil-izinli: the line and paragraph separator characters, not a year
      if (x === "") continue;
      if (x === "\t") { bitir(); cikti.push({ tur: "sekme" }); continue; }
      if (x === "\n") { bitir(); cikti.push({ tur: "kir" }); continue; }
      const h = harfler(x, bicim, p.a === true, satir.boy || BOY, eksik, satir.aralik || 0);
      const en = h.reduce((t, c) => t + c.en, 0);
      if (x.startsWith(" ")) { bitir(); cikti.push({ tur: "bosluk", h, en }); }
      else if (soz) { soz.h.push(...h); soz.en += en; }
      else soz = { tur: "soz", h, en };
    }
  }
  bitir();
  return cikti;
}

/** The lines of a paragraph in the given widths: the first line may start elsewhere than the rest. */
function satirlaraBol(oge, ilkEn, sonrakiEn) {
  const satirlar = [];
  let satir = [], x = 0;
  const en = () => (satirlar.length ? sonrakiEn : ilkEn);
  const bitir = (zorla) => {
    while (satir.at(-1)?.tur === "bosluk") satir.pop();
    satirlar.push({ oge: satir, zorla });
    satir = []; x = 0;
  };
  const kuyruk = [...oge];
  while (kuyruk.length) {
    const o = kuyruk.shift();
    if (o.tur === "kir") { bitir(true); continue; }
    if (o.tur === "sekme") {
      const hedef = (Math.floor(x / SEKME + 1e-6) + 1) * SEKME;
      if (hedef > en() && satir.length) bitir(false);
      else { satir.push({ tur: "bosluk", sabit: true, h: [], en: hedef - x }); x = hedef; }
      continue;
    }
    if (o.tur === "bosluk") { if (satir.length || !satirlar.length) { satir.push(o); x += o.en; } continue; }
    if (x + o.en <= en() + 0.01) { satir.push(o); x += o.en; continue; }
    if (satir.some((s) => s.tur === "soz")) { bitir(false); kuyruk.unshift(o); continue; }
    // one word longer than the line is cut where the line ends
    let n = 0, t = x;
    while (n < o.h.length && t + o.h[n].en <= en()) t += o.h[n++].en;
    n = Math.max(n, 1);
    satir.push({ tur: "soz", h: o.h.slice(0, n), en: t - x });
    bitir(false);
    if (n < o.h.length) { const kalan = o.h.slice(n); kuyruk.unshift({ tur: "soz", h: kalan, en: kalan.reduce((a, c) => a + c.en, 0) }); }
  }
  if (satir.length || !satirlar.length) bitir(true);
  else satirlar.at(-1).zorla = true;
  return satirlar;
}

const say = (v) => (Math.round(v * 100) / 100).toString();
const onalti = (n) => n.toString(16).padStart(4, "0").toUpperCase();

/** Puts the lines on pages. Each page is a list of drawing commands; `kullanilan` collects the glyphs of each font. */
function sayfala(satirlar) {
  const eksik = new Set();
  const kullanilan = new Map();
  const fontAdi = (y) => {
    if (!kullanilan.has(y)) kullanilan.set(y, { no: kullanilan.size + 1, glif: new Map() });
    return kullanilan.get(y);
  };
  const sayfalar = [[]];
  let y = A4.boy - KENAR.ust;
  const yeniSayfa = () => { sayfalar.push([]); y = A4.boy - KENAR.ust; };
  /** Draws glyphs from x at the baseline; neighbours in the same font go out as one string. */
  function ciz(h, x, taban, hedef = sayfalar.at(-1)) {
    let i = 0;
    while (i < h.length) {
      let j = i, hex = "", en = 0;
      while (j < h.length && h[j].y === h[i].y && h[j].boy === h[i].boy && h[j].alti === h[i].alti) {
        fontAdi(h[j].y).glif.set(h[j].g, h[j].kod);
        hex += onalti(h[j].g); en += h[j].en; j++;
      }
      if (h[i].aralik) hedef.push(`${say(h[i].aralik)} Tc`);
      hedef.push(`BT /F${fontAdi(h[i].y).no} ${h[i].boy} Tf ${say(x)} ${say(taban)} Td <${hex}> Tj ET`);
      if (h[i].aralik) hedef.push("0 Tc");
      if (h[i].alti) hedef.push(`0.6 w ${say(x)} ${say(taban - 1.8)} m ${say(x + en)} ${say(taban - 1.8)} l S`);
      x += en; i = j;
    }
    return x;
  }
  for (const s of satirlar) {
    const sol = KENAR.sol + (Number(s.sol) || 0) * CM;
    const asili = (Number(s.asili) || 0) * CM;
    const sag = A4.en - KENAR.sag;
    const no = typeof s.no === "string" && s.no !== "" ? s.no : "";
    const ilkX = no ? sol : sol - asili;
    const boy = s.boy || BOY;
    const satirBoyu = (SATIR_BOYU * boy) / BOY;
    const aralik = s.aralik || 0;
    const bol = satirlaraBol(sozler(s, eksik), sag - ilkX, sag - sol);
    if (y < A4.boy - KENAR.ust) y -= Number(s.once) || 0;
    // a heading is not left alone at the foot of a page
    if (s.birlikte && y - satirBoyu * (bol.length + 2) < KENAR.alt) yeniSayfa();
    bol.forEach((satir, i) => {
      if (y - satirBoyu < KENAR.alt) yeniSayfa();
      y -= satirBoyu;
      const taban = y + (3.6 * boy) / BOY;
      if (s.zemin) sayfalar.at(-1).push(`q ${ZEMIN_TONU} rg ${say(sol - 9)} ${say(y)} ${say(sag - sol + 9)} ${say(satirBoyu)} re f ${CIZGI_TONU} rg ${say(sol - 9)} ${say(y)} 2.5 ${say(satirBoyu)} re f Q`);
      if (TONLAR[s.ton]) sayfalar.at(-1).push(`${TONLAR[s.ton]} rg`);
      const bas = i === 0 ? ilkX : sol;
      const genis = sag - bas;
      const dolu = satir.oge.reduce((t, o) => t + o.en, 0);
      const bosluklar = satir.oge.filter((o) => o.tur === "bosluk" && !o.sabit).length;
      let x = bas, ek = 0;
      if (s.hiza === "center") x += Math.max(genis - dolu, 0) / 2;
      else if (s.hiza === "right") x += Math.max(genis - dolu, 0);
      else if (s.hiza === "both" && !satir.zorla && bosluklar) {
        // only the spaces after the last tab are stretched, so a column set by a tab stays where it is
        const sonSekme = satir.oge.findLastIndex((o) => o.sabit);
        const gerilen = satir.oge.filter((o, k) => k > sonSekme && o.tur === "bosluk").length;
        ek = gerilen ? Math.max(genis - dolu, 0) / gerilen : 0;
      }
      if (i === 0 && no) ciz(harfler(`${no} `, s.kalin ? 2 : 0, false, boy, eksik, aralik), sol - asili, taban);
      const sonSekme = satir.oge.findLastIndex((o) => o.sabit);
      satir.oge.forEach((o, k) => {
        if (o.tur === "soz") x = ciz(o.h, x, taban);
        else {
          const genislik = o.en + (k > sonSekme ? ek : 0);
          // the space is written too, so the words stay apart when the text is copied or searched
          ciz((o.h.length ? o.h : harfler(" ", 0, false, boy, undefined, aralik)).map((c) => ({ ...c, alti: false })), x, taban);
          if (o.h.some((c) => c.alti) && k > 0 && k < satir.oge.length - 1) sayfalar.at(-1).push(`0.6 w ${say(x)} ${say(taban - 1.8)} m ${say(x + genislik)} ${say(taban - 1.8)} l S`);
          x += genislik;
        }
      });
      if (TONLAR[s.ton]) sayfalar.at(-1).push("0 0 0 rg");
    });
    if (s.cizgi) {
      y -= 3;
      sayfalar.at(-1).push(`q ${CIZGI_TONU} RG 0.8 w ${say(KENAR.sol)} ${say(y)} m ${say(sag)} ${say(y)} l S Q`);
    }
    y -= Number(s.sonra) || 0;
  }
  if (eksik.size) throw Object.assign(new Error("pdf_harf"), { kod: "pdf_harf", harfler: [...eksik].slice(0, 12).join(" ") });
  sayfalar.forEach((sayfa, i) => {
    const h = harfler(`${i + 1} / ${sayfalar.length}`, 0, false, ALT_BOY);
    const en = h.reduce((t, c) => t + c.en, 0);
    ciz(h, (A4.en - en) / 2, 28, sayfa);
  });
  return { sayfalar, kullanilan };
}

function cmapYaz(glifler) {
  const sira = [...glifler].sort((a, b) => a[0] - b[0]);
  const bloklar = [];
  for (let i = 0; i < sira.length; i += 100) {
    const b = sira.slice(i, i + 100);
    bloklar.push(`${b.length} beginbfchar\n${b.map(([g, kod]) => `<${onalti(g)}> <${harfKodu(kod)}>`).join("\n")}\nendbfchar`);
  }
  return `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${bloklar.join("\n")}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;
}
const harfKodu = (kod) => Buffer.from(String.fromCodePoint(kod), "utf16le").swap16().toString("hex").toUpperCase();

const HIZALAR = new Set(["left", "center", "right", "both"]);
const sinirli = (v, ust) => Math.min(Math.max(Number(v) || 0, 0), ust);

/** The lines a page sent, checked and held within what a sheet can carry; null when the request is not that. */
export function pdfSatirlariOku(x) {
  if (!Array.isArray(x) || x.length === 0 || x.length > PDF_SATIR_AZAMI) return null;
  let harf = 0;
  const cikti = [];
  for (const s of x) {
    if (!s || typeof s !== "object" || !Array.isArray(s.parcalar) || s.parcalar.length > 2000) return null;
    const parcalar = [];
    for (const p of s.parcalar) {
      if (!p || typeof p.metin !== "string") return null;
      harf += p.metin.length;
      if (harf > PDF_HARF_AZAMI) return null;
      parcalar.push({ metin: p.metin, k: p.k === true, i: p.i === true, a: p.a === true });
    }
    cikti.push({
      parcalar,
      hiza: HIZALAR.has(s.hiza) ? s.hiza : "left",
      kalin: s.kalin === true,
      sol: sinirli(s.sol, 9),
      asili: sinirli(s.asili, 3),
      once: sinirli(s.once, 72),
      sonra: sinirli(s.sonra, 72),
      no: typeof s.no === "string" && s.no.length <= 8 ? s.no : "",
      birlikte: s.birlikte === true,
      // the report's looks, only where a line asks for them
      ...(s.boy ? { boy: Math.max(sinirli(s.boy, 24), 6) } : {}),
      ...(Object.hasOwn(TONLAR, s.ton) ? { ton: s.ton } : {}),
      ...(sinirli(s.aralik, 3) ? { aralik: sinirli(s.aralik, 3) } : {}),
      ...(s.cizgi === true ? { cizgi: true } : {}),
      ...(s.zemin === true ? { zemin: true } : {}),
    });
  }
  return cikti;
}

/** The PDF of the lines. `satirlar`: { parcalar: [{metin,k,i,a}], hiza, kalin, sol, asili, once, sonra, no, birlikte, boy, ton, aralik, cizgi, zemin }. */
export function pdfYap(satirlar) {
  const { sayfalar, kullanilan } = sayfala(satirlar);
  const nesneler = [];
  const ekle = (govde) => nesneler.push(govde);
  const yerAyir = () => ekle(null);
  const akis = (veri, ek = "") => {
    const s = deflateSync(veri);
    return Buffer.concat([Buffer.from(`<< /Length ${s.length} /Filter /FlateDecode${ek} >>\nstream\n`), s, Buffer.from("\nendstream")]);
  };
  const katalog = yerAyir(), agac = yerAyir();
  const fontlar = [...kullanilan].map(([y, k]) => {
    const dosya = ekle(akis(y.sfnt, ` /Length1 ${y.sfnt.length}`));
    // the six letters before the name mark a font embedded for this file
    const ad = `KCDAA${String.fromCharCode(64 + k.no)}+${y.ad}`;
    const tanim = ekle(`<< /Type /FontDescriptor /FontName /${ad} /Flags ${y.egik ? 70 : 6} /FontBBox [${y.kutu.join(" ")}] /ItalicAngle ${y.egik ? -10 : 0} /Ascent ${y.yukari} /Descent ${y.asagi} /CapHeight 670 /StemV 80 /FontFile2 ${dosya} 0 R >>`);
    const genislikler = [...k.glif.keys()].sort((a, b) => a - b).map((g) => `${g} [${y.genislik(g)}]`).join(" ");
    const alt = ekle(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${ad} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${tanim} 0 R /W [${genislikler}] /CIDToGIDMap /Identity >>`);
    const harita = ekle(akis(Buffer.from(cmapYaz(k.glif))));
    const no = ekle(`<< /Type /Font /Subtype /Type0 /BaseFont /${ad} /Encoding /Identity-H /DescendantFonts [${alt} 0 R] /ToUnicode ${harita} 0 R >>`);
    return `/F${k.no} ${no} 0 R`;
  });
  const sayfaNolari = sayfalar.map((komutlar) => {
    const icerik = ekle(akis(Buffer.from(komutlar.join("\n"))));
    return ekle(`<< /Type /Page /Parent ${agac} 0 R /MediaBox [0 0 ${A4.en} ${A4.boy}] /Resources << /Font << ${fontlar.join(" ")} >> >> /Contents ${icerik} 0 R >>`);
  });
  const kunye = ekle("<< /Producer (KCD Hukuk) >>");
  nesneler[katalog - 1] = `<< /Type /Catalog /Pages ${agac} 0 R /Lang (tr-TR) >>`;
  nesneler[agac - 1] = `<< /Type /Pages /Count ${sayfaNolari.length} /Kids [${sayfaNolari.map((n) => `${n} 0 R`).join(" ")}] >>`;
  const parcalar = [Buffer.from("%PDF-1.7\n%\xe2\xe3\xcf\xd3\n", "latin1")];
  let yer = parcalar[0].length;
  const yerler = nesneler.map((govde, i) => {
    const b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), Buffer.from(govde), Buffer.from("\nendobj\n")]);
    const bas = yer;
    parcalar.push(b);
    yer += b.length;
    return bas;
  });
  parcalar.push(Buffer.from(`xref\n0 ${nesneler.length + 1}\n0000000000 65535 f \n${yerler.map((y) => `${String(y).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${nesneler.length + 1} /Root ${katalog} 0 R /Info ${kunye} 0 R >>\nstartxref\n${yer}\n%%EOF\n`));
  return Buffer.concat(parcalar);
}
