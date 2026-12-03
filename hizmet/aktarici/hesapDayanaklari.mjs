// Consolidated primary texts supplement the Gazette index when an amendment has an uninformative title.
import { createHash } from "node:crypto";
import { inflateSync } from "node:zlib";
import { yeniSatirAdi } from "./resmiOran.mjs";
import { TARIFE_AILELERI } from "./hesapGazete.mjs";
const usul = "Usul ve genel", icra = "İcra ve iflas", is = "İş hukuku", ceza = "Ceza";
const aile = "Aile ve miras", kira = "Kira ve taşınmaz", zarar = "Tazminat", ticaret = "Ticaret", vergi = "Vergi ve idare";
const laws = [
  ["1.5.3095","Kanuni Faiz ve Temerrüt Faizi",[usul,icra,kira,ticaret,zarar]],
  ["1.5.6100","Hukuk Muhakemeleri Kanunu",[usul,icra]],
  ["1.3.2004","İcra ve İflas Kanunu",[icra,ticaret]],
  ["1.3.7201","Tebligat Kanunu",[usul,icra,vergi]],
  ["1.5.4857","İş Kanunu",[is]], ["1.5.1475","1475 sayılı İş Kanunu",[is]],
  ["1.5.5510","Sosyal Sigortalar ve Genel Sağlık Sigortası Kanunu",[is,zarar]],
  ["1.5.6356","Sendikalar ve Toplu İş Sözleşmesi Kanunu",[is]], ["1.5.4447","İşsizlik Sigortası Kanunu",[is]],
  ["1.5.4054","Rekabetin Korunması Hakkında Kanun",[ticaret]],
  ["1.5.5237","Türk Ceza Kanunu",[ceza]], ["1.5.5271","Ceza Muhakemesi Kanunu",[ceza]],
  ["1.5.5275","Ceza ve Güvenlik Tedbirlerinin İnfazı Hakkında Kanun",[ceza]],
  ["1.5.5395","Çocuk Koruma Kanunu",[ceza]],
  ["1.5.4721","Türk Medenî Kanunu",[aile,kira]], ["1.5.6098","Türk Borçlar Kanunu",[kira,zarar,is,icra,ticaret]],
  ["1.5.2918","Karayolları Trafik Kanunu",[zarar]], ["1.5.2942","Kamulaştırma Kanunu",[kira]],
  ["1.5.6102","Türk Ticaret Kanunu",[ticaret,icra]], ["1.5.6769","Sınai Mülkiyet Kanunu",[ticaret]],
  ["1.4.193","Gelir Vergisi Kanunu",[vergi,is,kira,ticaret]], ["1.4.213","Vergi Usul Kanunu",[vergi]],
  ["1.5.3065","Katma Değer Vergisi Kanunu",[vergi]], ["1.3.6183","Amme Alacaklarının Tahsil Usulü",[usul,vergi]],
  ["1.5.2577","İdari Yargılama Usulü Kanunu",[usul,vergi]], ["1.5.492","Harçlar Kanunu",[usul,icra,kira,ticaret]],
  ["1.5.488","Damga Vergisi Kanunu",[usul,is,vergi,ticaret]], ["1.3.7338","Veraset ve İntikal Vergisi Kanunu",[aile]],
];
const lawDocuments = laws.map(([file,name,gruplar]) => ({
  tablo: "kanun-" + file.split(".").at(-1), ad: name, gruplar,
  adres: "https://www.mevzuat.gov.tr/MevzuatMetin/" + file + ".pdf",
}));

/**
 * The tariff sources (20-S-02). Their ids carry no year, so a new year needs no new id and no code. What changes with the calendar is
 * DATA: each source lists the addresses of the published documents with the year each covers (`yil`), and the newest is used.
 * `izle`: the published document watched for change; `oku`: the page a reader reads (`pdf` = the Ministry's list, `gazete` = the notice's
 * own page of the public gazette). A person adds ONE line to `adresler` when a new year's document is published (docs/BAKIM.md);
 * until then the status says the new year's address is missing and the reader proposes nothing for it.
 */
const TARIFE_KAYNAKLARI = [
  { id: "veraset", ad: "GİB · veraset ve intikal vergisi tarifesi", gruplar: [aile], izle: [
    { yil: 2026, adres: "https://cdn.gib.gov.tr/api/gibportal-file/file/getFile?objectKey=MEVZUAT_TEBLIGLER%2FUNIVERSAL%2F2025%2F7338_Teblig57.pdf" }, // yil-izinli: the address of a published notice, which is how the document is identified (source data)
  ] },
  { id: "damga", ad: "GİB · damga vergisi tebliği", gruplar: [usul, is, ticaret], izle: [
    { yil: 2026, adres: "https://cdn.gib.gov.tr/api/gibportal-file/file/getFile?objectKey=MEVZUAT_TEBLIGLER%2FUNIVERSAL%2F2025%2F488_Teblig71.pdf" }, // yil-izinli: the address of a published notice, which is how the document is identified (source data)
  ] },
  { id: "kidem", ad: "ÇSGB · kıdem tazminatı tavanları", gruplar: [is], okuyucu: kidemOnerileri,
    izle: [{ yil: 2026, adres: "https://csgb.gov.tr/Media/ydelgoxf/kidem-tazminati-yillar-1980-2026.pdf" }], // yil-izinli: the address of the Ministry's list, which is how the document is identified (source data)
    oku: { tur: "pdf", adresler: [{ yil: 2026, adres: "https://csgb.gov.tr/Media/ydelgoxf/kidem-tazminati-yillar-1980-2026.pdf" }] } }, // yil-izinli: the address of the Ministry's list, which is how the document is identified (source data)
  { id: "bilirkisi", ad: "Adalet Bakanlığı · bilirkişilik tarifesi", gruplar: [usul], okuyucu: bilirkisiOnerileri,
    izle: [{ yil: 2026, adres: "https://rayp.adalet.gov.tr/resimler/109/dosya/2026-yili-bilirkisilik-asgari-ucret-tarifesi06-01-20268-15-am.pdf" }], // yil-izinli: the address of a published notice, which is how the document is identified (source data)
    oku: { tur: "gazete", adresler: [{ yil: 2026, adres: "https://www.resmigazete.gov.tr/eskiler/2025/12/20251226-4.htm" }] } }, // yil-izinli: the address of a published notice (RG 26.12.2025), which is how the document is identified
  { id: "arabuluculuk", ad: "Adalet Bakanlığı · arabuluculuk tarifesi", gruplar: [usul], okuyucu: arabuluculukOnerileri,
    izle: [{ yil: 2026, adres: "https://adb.adalet.gov.tr/Resimler/SayfaDokuman/202512261346231902026%20Y%C4%B1l%C4%B1%20Arabuluculuk%20Asgari%20%C3%9Ccret%20Tarifesi.pdf" }], // yil-izinli: the address of a published notice, which is how the document is identified (source data)
    oku: { tur: "gazete", adresler: [{ yil: 2026, adres: "https://www.resmigazete.gov.tr/eskiler/2025/12/20251226-3.htm" }] } }, // yil-izinli: the address of a published notice (RG 26.12.2025), which is how the document is identified
  { id: "tanik", ad: "Adalet Bakanlığı · tanıklık ücret tarifesi", gruplar: [usul], okuyucu: tanikOnerileri,
    oku: { tur: "gazete", adresler: [{ yil: 2026, adres: "https://www.resmigazete.gov.tr/eskiler/2025/12/20251226-5.htm" }] } }, // yil-izinli: the address of a published notice (RG 26.12.2025), which is how the document is identified
  { id: "spk-kar-payi", ad: "SPK · Kâr Payı Rehberi", gruplar: [ticaret], izle: [{ yil: null, adres: "https://spk.gov.tr/data/61e36c231b41c61270320816/859e4db6594df9526ad7142bdd5d9c02.pdf" }] },
];
/** The newest listed address of a source (the one with the latest year), as `{ yil, adres }`. */
const enYeni = (liste) => [...(liste ?? [])].sort((x, y) => (y.yil ?? 0) - (x.yil ?? 0))[0] ?? null;
const tariffDocuments = TARIFE_KAYNAKLARI.filter((k) => k.izle).map((k) => ({ tablo: "belge-" + k.id, ad: k.ad, gruplar: k.gruplar, adres: enYeni(k.izle).adres }));
/** The laws the calculators and deadlines rest on, for the gazette index match (20-S-06). */
export const IZLENEN_KANUNLAR = laws.map(([file, ad]) => ({ no: file.split(".").at(-1), ad }));
export const DAYANAKLAR = [...lawDocuments, ...tariffDocuments];

/**
 * Best-effort text of a small PDF: the deflate streams are opened and the strings of the text operators are read. A PDF whose
 * fonts are encoded in a way this does not follow gives little or no text, and then no suggestion is made (never a guess).
 */
const AKIS_AZAMI = 20_000_000;
export function pdfMetni(buf) {
  const parcalar = [];
  const ham = buf.toString("latin1");
  for (const m of ham.matchAll(/stream\r?\n/g)) {
    const bas = m.index + m[0].length;
    const son = ham.indexOf("endstream", bas);
    if (son < 0) continue;
    let veri;
    // R-28: one stream opens to at most 20 MB; a bigger one (a deflate bomb) is skipped, as an unreadable one is
    try { veri = inflateSync(buf.subarray(bas, son), { maxOutputLength: AKIS_AZAMI }).toString("latin1"); } catch { continue; }
    for (const satir of veri.split(/\r?\n|T\*|ET/)) {
      let metin = "";
      for (const t of satir.matchAll(/\(((?:\\.|[^\\)])*)\)|<([0-9A-Fa-f\s]+)>/g)) {
        if (t[1] !== undefined) metin += t[1].replace(/\\([()\\])/g, "$1").replace(/\\(\d{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)));
        else {
          const h = t[2].replace(/\s+/g, "");
          const b = Buffer.from(h.length % 2 ? h + "0" : h, "hex");
          // two-byte glyph codes (UTF-16BE) or plain bytes
          metin += b.length % 2 === 0 && b.some((x, i) => i % 2 === 0 && x === 0) ? Buffer.from(b).swap16().toString("utf16le") : b.toString("latin1");
        }
      }
      if (metin.trim()) parcalar.push(metin);
    }
  }
  return parcalar.join("\n").slice(0, 200000);
}

async function pdfOzeti(response, metinIste = false) {
  if (response.status !== 200 || !response.body || !/pdf|octet-stream/i.test(response.headers.get("content-type") ?? "")) throw Error();
  const reader = response.body.getReader(), hash = createHash("sha256");
  let length = 0, prefix = Buffer.alloc(0), tail = Buffer.alloc(0);
  const parcalar = [];
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 12000000) { await reader.cancel(); throw Error(); }
      const chunk = Buffer.from(value);
      if (prefix.length < 5) prefix = Buffer.concat([prefix,chunk.subarray(0,5)]).subarray(0,5);
      tail = Buffer.concat([tail,chunk.subarray(-1024)]).subarray(-1024);
      hash.update(chunk);
      if (metinIste) parcalar.push(chunk);
    }
  } finally { reader.releaseLock(); }
  if (prefix.toString() !== "%PDF-" || !tail.includes("%%EOF")) throw Error();
  const surum = hash.digest("hex");
  return metinIste ? { surum, metin: pdfMetni(Buffer.concat(parcalar)) } : { surum };
}

/** Read on manual POST only. First sight establishes a reviewable baseline. PDF differences require legal review. */
export async function hesapDayanaklariniKontrol(once, getir, year, sources = DAYANAKLAR) {
  const result = {};
  const gib = "https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey=";
  // the year of today and the next one (a tariff is published in December): the list follows the calendar, never a fixed year
  const years = new Set([year, year + 1, ...Object.keys(once).filter(k => /^gib-tarife-\d{4}$/.test(k)).map(k => Number(k.slice(-4)))]);
  const documents = [...sources, ...[...years].map(y => ({
    tablo: "gib-tarife-"+y, ad: y+" GİB gelir vergisi tarifesi", gruplar:[vergi,is,kira,ticaret],
    adres: gib+encodeURIComponent("arsiv/yardim-kaynaklar/yararli-bilgiler/gelir-vergisi-tarifeleri/gelir-vergisi-tarifesi-"+y+".pdf"),
  }))];
  for (let i = 0; i < documents.length; i += 5) {
    await Promise.all(documents.slice(i,i+5).map(async doc => {
      const { tablo, ad, adres, gruplar } = doc;
      // a review kept under the old id that carried a year (`belge-kidem-2026`, same address) moves to the id without it (20-S-02)
      const eskiKimlik = Object.keys(once).find((k) => k.startsWith(tablo + "-") && /^\d{4}$/.test(k.slice(tablo.length + 1)) && once[k]?.adres === adres);
      const prior = once[tablo]?.adres === adres ? once[tablo] : eskiKimlik ? once[eskiKimlik] : {};
      const base = { ...prior, tablo, ad, adres, gruplar, kabul: prior.kabul ?? "" };
      try {
        const headers = {};
        if (prior.etag && prior.surum) headers["if-none-match"] = prior.etag;
        else if (prior.modified && prior.surum) headers["if-modified-since"] = prior.modified;
        const response = await getir(adres,{headers, redirect:"error",signal:AbortSignal.timeout(8000)});
        if (response.status === 304 && prior.surum && Object.keys(headers).length) {
          result[tablo] = { ...base, hata:false };
          return;
        }
        const gibMi = /^gib-tarife-\d{4}$/.test(tablo);
        const { surum, metin } = await pdfOzeti(response, gibMi);
        result[tablo] = { ...base, surum, ...(gibMi ? { metin: tarifeSatirlari(metin) } : {}), etag:response.headers.get("etag"), modified:response.headers.get("last-modified"), pasaj: ad+" · PDF SHA-256 "+surum, hata:false };
      } catch { result[tablo] = { ...base, hata:true }; }
    }));
  }
  return result;
}

/** Only the lines of an extracted tariff text that can matter (headings, amounts, rates), so little text is kept. */
export function tarifeSatirlari(metin) {
  return String(metin ?? "").split(/\r?\n/).map(x => x.replace(/\s+/g, " ").trim()).filter(x => /%|TL|₺|ücret|tarife/i.test(x)).join("\n").slice(0, 6000);
}

const tutar = x => Number(x.replace(/\./g, ""));

/** One table of five brackets from its lines: four ascending upper limits and five rates between 0 and 100, or null. */
function dilimTablosu(satirlar) {
  const satirlarVeri = [];
  for (const satir of satirlar) {
    const oran = /%\s*(\d{1,3}(?:,\d+)?)\s*$/.exec(satir.replace(/[.;]+$/, ""));
    if (!oran) continue;
    const yuzde = Number(oran[1].replace(",", "."));
    if (!(yuzde >= 0 && yuzde <= 100)) return null;
    const ilk = /(\d{1,3}(?:\.\d{3})+)/.exec(satir);
    satirlarVeri.push({ sinir: ilk ? tutar(ilk[1]) : null, yuzde });
  }
  if (satirlarVeri.length !== 5) return null;
  const sinirlar = satirlarVeri.slice(0, 4).map(x => x.sinir);
  if (sinirlar.some(n => !Number.isSafeInteger(n) || n <= 0)) return null;
  if (!sinirlar.every((n, i) => i === 0 || n > sinirlar[i - 1])) return null;
  const son = satirlarVeri[4].sinir;
  if (son !== null && son < sinirlar[3]) return null;
  const oranlar = satirlarVeri.map(x => x.yuzde);
  if (!oranlar.every((n, i) => i === 0 || n >= oranlar[i - 1])) return null;
  return { sinirlar, oranlar };
}

/**
 * GVK m.103: the proposals of one income-tax tariff text, for the year its source key names. The text is accepted by its
 * structure, not by a fingerprint: a heading that names the same year, then a table for wages and one for other income, each
 * with four ascending limits and five rates between 0 and 100. Anything else gives no proposal. A person approves every row.
 */
export function gibTarifeOnerileri(document) {
  const yil = /^gib-tarife-(\d{4})$/.exec(document?.tablo ?? "")?.[1];
  if (!document || document.hata || !yil || typeof document.metin !== "string") return [];
  const satirlar = document.metin.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const baslik = satirlar.findIndex(x => /gelir vergisi tarifesi/i.test(x) && x.includes(yil));
  if (baslik < 0) return [];
  const govde = satirlar.slice(baslik + 1);
  const disi = govde.findIndex(x => /ücret\s*dışı|ücret\s*dışındaki/i.test(x) && !/%/.test(x));
  const ucretBasi = govde.findIndex(x => /ücret/i.test(x) && !/ücret\s*dışı/i.test(x) && !/%/.test(x));
  if (disi < 0 || ucretBasi < 0 || ucretBasi > disi) return [];
  const tablolar = { "gelir-vergisi": dilimTablosu(govde.slice(ucretBasi + 1, disi)), "gelir-vergisi-ucret-disi": dilimTablosu(govde.slice(disi + 1)) };
  if (!tablolar["gelir-vergisi"] || !tablolar["gelir-vergisi-ucret-disi"]) return [];
  const oneriler = [];
  for (const [tablo, t] of Object.entries(tablolar)) {
    const ekle = (alan, b) => oneriler.push({ tablo, alan, b, a: `${yil}-01-01`, satir: yeniSatirAdi(tablo, alan, `${yil}-01-01`, `${yil}-12-31`), kaynak: "GİB · " + document.adres + " · " + document.surum });
    t.sinirlar.forEach((n, i) => ekle((i + 1) + ". dilim üst sınırı", n));
    t.oranlar.forEach((n, i) => ekle((i + 1) + ". dilim oranı", n));
  }
  return oneriler;
}

// ---------- 17-S-03: proposals from the text of a published source (the severance ceiling; nothing is written here) ----------

const gunMu = (g, a, y) => {
  const iso = `${y}-${a}-${g}`;
  const t = new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(+t) && t.toISOString().startsWith(iso) ? iso : null;
};

/**
 * The Ministry's real list (a PDF) gives the amounts of its newer rows in a font whose letters are numbered, not written: the text
 * of such a line is every character moved 29 places down. A row there is `period`, `(**)`, `amount ,` on three lines. It is turned
 * into the line `period : amount` ONLY when the line after "(**)" decodes to an amount and nothing else; every other line is kept as it was.
 */
export function kidemPdfMetniDuzelt(metin) {
  const satirlar = String(metin ?? "").split("\n");
  const coz = (l) => [...l].map((c) => (c.charCodeAt(0) < 0x4c ? String.fromCharCode(c.charCodeAt(0) + 29) : c)).join("").trim();
  const cikti = [];
  for (let i = 0; i < satirlar.length; i++) {
    const donem = /^\s*(\d{2}\.\d{2}\.\d{4}) {1,3}- {1,3}(\d{2}\.\d{2}\.\d{4})\s*$/.exec(satirlar[i]);
    const tutar = donem && /^\(\*+\)\s*$/.test(satirlar[i + 1] ?? "") ? /^((?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})[\s,\u0080-\u009f]*$/.exec(coz(satirlar[i + 2] ?? "")) : null;
    if (donem && tutar) {
      cikti.push(`${donem[1]} - ${donem[2]} : ${tutar[1]}`);
      i += 2;
    } else cikti.push(satirlar[i]);
  }
  return cikti.join("\n");
}

/**
 * The severance ceiling (kıdem tazminatı tavanı) from the text of the Ministry's list: every "period - amount" of this year and
 * the year before, as a row of the dated table (`a` = "<start> – <end>", `b` = the amount) with the exact quoted line. The older
 * history is in the table already. Anything the reader is not sure of withholds ALL rows: a text that does not speak of the
 * severance ceiling, a day that does not exist, an end before its start, an amount of nothing, the same period with two
 * amounts, periods that overlap. A person approves every row; the amount is read, never worked out.
 */
export function kidemOnerileri(metin, adres, yil) {
  const duz = kidemPdfMetniDuzelt(String(metin ?? "")).replace(/\s+/g, " ").trim();
  // the text says what it is, or (the real list's heading is in a font that gives no text) it begins as the Ministry's list does
  if (!/k[ıi]dem\s+tazminat/.test(duz.toLocaleLowerCase("tr-TR")) && !/12\.09\.1980 - 30\.04\.1981 40\.500/.test(duz)) return [];
  const satirlar = [];
  for (const m of duz.matchAll(/(\d{2})[./](\d{2})[./](\d{4}) ?[-–—] ?(\d{2})[./](\d{2})[./](\d{4}) ?:? ?((?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})(?: ?(?:TL|₺))?/g)) {
    if (Number(m[3]) < yil - 1) continue;
    const bas = gunMu(m[1], m[2], m[3]), son = gunMu(m[4], m[5], m[6]);
    const b = Number(m[7].replaceAll(".", "").replace(",", "."));
    if (!bas || !son || son < bas || !(b > 0) || !Number.isSafeInteger(Math.round(b * 100))) return [];
    satirlar.push({ bas, son, b, kaynakMetni: m[0].trim() });
  }
  const donemler = new Map();
  for (const x of satirlar) {
    const once = donemler.get(x.bas + x.son);
    if (once && once.b !== x.b) return [];
    donemler.set(x.bas + x.son, x);
  }
  const sirali = [...donemler.values()].sort((x, y) => (x.bas < y.bas ? -1 : x.bas > y.bas ? 1 : 0));
  if (sirali.some((x, i) => i > 0 && sirali[i - 1].son >= x.bas)) return [];
  return sirali.map((x) => ({ tablo: "kidem-tavani", satir: { a: `${x.bas} – ${x.son}`, b: x.b }, kaynakMetni: x.kaynakMetni, kaynakAdresi: adres }));
}

// ---------- 19-S-07: readers for notices of the public gazette (www.resmigazete.gov.tr, the notice's own page) ----------

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const ENTITE = { nbsp: " ", amp: "&", quot: '"', lt: "<", gt: ">", apos: "'" };

/**
 * The text of a notice page of the gazette (an HTML page in the Turkish Windows code page): comments, styles and tags dropped,
 * entities read, every run of white space one space. One line, so a sentence that the page broke across lines is whole again.
 */
export function gazeteMetni(bayt) {
  const html = new TextDecoder("windows-1254").decode(bayt);
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#\d+|[a-z]+);/gi, (m, k) => (k[0] === "#" ? String.fromCharCode(Number(k.slice(1))) : (ENTITE[k.toLowerCase()] ?? " ")))
    .replace(/\s+/g, " ")
    .trim();
}

/** "26 Aralık 2025 CUMA … Sayı : 33119" at the head of a notice page → { gun: "26.12.2025", sayi: "33119" }, or null. */
function gazeteBasligi(duz) {
  const g = new RegExp(`(\\d{1,2}) (${AYLAR.join("|")}) (\\d{4}) [A-ZÇĞİÖŞÜ]+ .{0,40}?Sayı : (\\d{4,6})`).exec(duz);
  return g ? { gun: `${g[1].padStart(2, "0")}.${String(AYLAR.indexOf(g[2]) + 1).padStart(2, "0")}.${g[3]}`, sayi: g[4] } : null;
}

/** A Turkish amount: "9.000,00" or "5900,00" → 9000 / 5900; anything else null. */
const tlSayi = (x) => (/^(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}$/.test(x) ? Number(x.replaceAll(".", "").replace(",", ".")) : null);
const KESME = "[’']";

/** Exactly ONE match of the sentence, or null (none or several is "not sure"). */
const tekEslesme = (duz, desen) => {
  const hepsi = [...duz.matchAll(new RegExp(desen, "g"))];
  return hepsi.length === 1 ? hepsi[0] : null;
};

/**
 * The arabuluculuk tariff of this year, from the notice's own page: the two minimum amounts the program's table already has
 * (article 7, paragraphs 6 and 7). Each is read from its sentence, quoted exactly, and only when the page is this year's tariff
 * (title and entry into force say the year). A sentence that is not there once, whole, gives no row. Nothing else is read: the
 * attached tables of the tariff are not in this page.
 */
export function arabuluculukOnerileri(metin, adres, yil) {
  const duz = String(metin ?? "").replace(/\s+/g, " ");
  if (!duz.toLocaleUpperCase("tr-TR").includes(`${yil} YILI ARABULUCULUK ASGARİ ÜCRET TARİFESİ`) || !duz.includes(`Bu Tarife 1/1/${yil} tarihinde yürürlüğe girer`)) return [];
  const tutar = "(\\d{1,3}(?:\\.\\d{3})*,\\d{2}|\\d+,\\d{2})";
  const satirlar = [
    ["Anlaşma halinde asgari ücret", `anlaşma bedeline bakılmaksızın arabuluculuk ücreti ${tutar} TL${KESME}den az olamaz\\.`],
    ["Anlaşma halinde asgari ücret · ticari ve ortaklığın giderilmesi", `Ortaklığın giderilmesine ilişkin uyuşmazlıklar ile ticari uyuşmazlıklarda, arabuluculuk sürecinin sonunda anlaşma sağlanması halinde, arabuluculuk ücreti bu Tarifenin ikinci kısmına göre belirlenir\\. Ancak bu ücret ${tutar} TL${KESME}den az olamaz\\.`],
  ];
  return satirlar.flatMap(([alan, desen]) => {
    const m = tekEslesme(duz, desen);
    const b = m ? tlSayi(m[1]) : null;
    return m && b !== null && b > 0 ? [{ tablo: "arabuluculuk-dilim", satir: { a: yeniSatirAdi("arabuluculuk-dilim", alan, `${yil}-01-01`, `${yil}-12-31`), b }, kaynakMetni: m[0], kaynakAdresi: adres }] : [];
  });
}

/**
 * The expert-fee tariff of this year, from the notice's own page: the one figure that stands in the text (article 7, the fee for
 * private-law legal persons). The fees of the courts are a picture in the page and are NOT read. The row is named the way the
 * program's table names such rows: category | period | source (the gazette's date and number, read from the page head).
 */
export function bilirkisiOnerileri(metin, adres, yil) {
  const duz = String(metin ?? "").replace(/\s+/g, " ");
  const bas = gazeteBasligi(duz);
  if (!bas || !duz.toLocaleUpperCase("tr-TR").includes(`${yil} YILI BİLİRKİŞİLİK ASGARİ ÜCRET TARİFESİ`) || !duz.includes(`Bu Tarife 1/1/${yil} tarihinde yürürlüğe girer`)) return [];
  const m = tekEslesme(duz, "Bu Tarifeye göre özel hukuk tüzel kişilerine 6 ncı maddede belirtilen dava ve işler için (\\d+,\\d{2}|\\d{1,3}(?:\\.\\d{3})+,\\d{2}) TL bilirkişi ücreti verilir\\.");
  const b = m ? tlSayi(m[1]) : null;
  if (!m || b === null || b <= 0) return [];
  return [{ tablo: "bilirkisi", satir: { a: `Özel hukuk tüzel kişisi | ${yil}-01-01 – ${yil}-12-31 | RG ${bas.gun} / ${bas.sayi}`, b }, kaynakMetni: m[0], kaynakAdresi: adres }];
}

/**
 * The witness-fee tariff of the year, from the notice's own page (article 4: the daily lower and upper fee, quoted exactly) for the
 * two values of the program's table. Read only when the page is that year's tariff (title) and says on which day it starts (its
 * "yürürlük" article, any day of that year); the rows are dated from that day to the end of the year. A sentence that is not there once,
 * whole, with a lower limit above zero and not above the upper one, gives no row. Nothing else is read.
 * The notice is issued under CMK m.61 (criminal procedure); whether the same figures are the civil courts' (HMK m.265) is a lawyer's call.
 */
export function tanikOnerileri(metin, adres, yil) {
  const duz = String(metin ?? "").replace(/\s+/g, " ");
  if (!duz.toLocaleUpperCase("tr-TR").includes(`${yil} YILI TANIKLIK ÜCRET TARİFESİ`)) return [];
  const bas = tekEslesme(duz, "Bu Tarife (\\d{1,2})/(\\d{1,2})/(\\d{4}) tarihinde yürürlüğe girer\\.");
  const baslangic = bas && Number(bas[3]) === yil ? gunMu(bas[1].padStart(2, "0"), bas[2].padStart(2, "0"), bas[3]) : null;
  const tutar = "(\\d{1,3}(?:\\.\\d{3})*,\\d{2}|\\d+,\\d{2})";
  const m = tekEslesme(duz, `Tanığa, tanıklık nedeniyle kaybettiği zamanla orantılı olarak günlük ${tutar} ilâ ${tutar} Türk Lirasına kadar ücret ödenir\\.`);
  const alt = m ? tlSayi(m[1]) : null, ust = m ? tlSayi(m[2]) : null;
  if (!baslangic || !m || alt === null || ust === null || !(alt > 0) || alt > ust) return [];
  return [["Günlük ücret · alt sınır", alt], ["Günlük ücret · üst sınır", ust]].map(([ad, b]) => ({
    tablo: "tanik-ucreti", satir: { a: yeniSatirAdi("tanik-ucreti", ad, baslangic, `${yil}-12-31`), b }, kaynakMetni: m[0], kaynakAdresi: adres,
    neAnlama: "Tanıklık ücret tarifesi yayımlandı (CMK m.61); hukuk davalarında uygulanacak tutarı avukat onaylar",
  }));
}

/** The tariff source of a source id (`belge-<id>`), or null. */
const tarifeKaynagi = (tablo) => TARIFE_KAYNAKLARI.find((k) => "belge-" + k.id === tablo) ?? null;

/**
 * The sources whose newest listed address is older than the year asked for: the tariff of a new year may be out and nobody has listed its
 * address yet. `{ tablo, ad, sonYil }`; a source with no year (it is not a yearly document) is never listed. A person adds one line.
 */
export function adresiEksikKaynaklar(bugunYili, ilanlar = []) {
  return TARIFE_KAYNAKLARI.flatMap((k) => {
    const sonYil = Math.max(enYeni(k.izle)?.yil ?? 0, enYeni(k.oku?.adresler)?.yil ?? 0);
    // 20-S-05: a notice the gazette's index announced, published in or after the year of the newest listed address, is known too
    const bilinen = ilanlar.some((i) => ailenin("belge-" + k.id, i.aile) && Number(String(i.gun).slice(0, 4)) >= sonYil);
    return sonYil > 0 && sonYil < bugunYili && !bilinen ? [{ tablo: "belge-" + k.id, ad: k.ad, sonYil }] : [];
  });
}
/** Does the announced family belong to this source? */
const ailenin = (tablo, aile) => TARIFE_AILELERI.some((f) => f.aile === aile && f.kaynak === tablo);
/** Has this source a reader that can read a notice (so its figures can be proposed the day it is announced)? */
export const okuyucusuVar = (tablo) => Boolean(tarifeKaynagi(tablo)?.okuyucu && tarifeKaynagi(tablo)?.oku?.tur === "gazete");

/** One proposal of a reader: its identity. The same fact from a re-read is the same proposal; another day or figure is another. */
export const adayAnahtari = (a) => `aday|${a.tablo}|${a.satir.a}|${a.satir.b}`;

/**
 * On request or in the daily check (never by itself otherwise): reads the newest listed page of one known source from the address the
 * relay holds for it and returns the rows its reader proposes. `{ ok: true, satirlar }`; `kaynak_yok` for a source nobody listed;
 * `ulasilamadi` when the page cannot be read. Nothing is written anywhere; the address is never one the caller named. The reader is told
 * the later of the address's year and today's year, so a page of an older year proposes nothing (it says its own year).
 */
export async function metindenOneriler(tablo, getir, yil, kaynaklar = DAYANAKLAR) {
  const doc = kaynaklar.find((d) => d.tablo === tablo);
  const k = tarifeKaynagi(tablo);
  if (!doc && !k?.oku) return { ok: false, kod: "kaynak_yok" };
  const oku = k?.okuyucu, adres = enYeni(k?.oku?.adresler);
  if (!oku || !adres) return { ok: true, satirlar: [] };
  const okuYili = Math.max(adres.yil ?? 0, yil);
  try {
    if (k.oku.tur === "gazete") {
      // the notice's own page on the gazette's public site: a plain GET, no account, nothing paid
      const response = await getir(adres.adres, { redirect: "error", signal: AbortSignal.timeout(15000) });
      if (response.status !== 200) throw Error();
      return { ok: true, satirlar: oku(gazeteMetni(Buffer.from(await response.arrayBuffer()).subarray(0, 2_000_000)), adres.adres, okuYili) };
    }
    const response = await getir(adres.adres, { redirect: "error", signal: AbortSignal.timeout(15000) });
    const { metin } = await pdfOzeti(response, true);
    return { ok: true, satirlar: oku(metin, adres.adres, okuYili) };
  } catch {
    return { ok: false, kod: "ulasilamadi" };
  }
}

/**
 * The daily check's readers (20-S-02): every source that has a reader is read once; what a reader proposes literally becomes a
 * candidate `{ anahtar, kaynak, tablo, satir: { a, b }, kaynakMetni, kaynakAdresi }`. `okunanlar` are the sources that could be read
 * (an empty list from a page that was read means "nothing proposed", a page that could not be read keeps its earlier candidates).
 */
export async function okuyuculariCalistir(getir, bugunYili, ilanlar = []) {
  const adaylar = [], okunanlar = [];
  for (const k of TARIFE_KAYNAKLARI) {
    if (!k.okuyucu) continue;
    const tablo = "belge-" + k.id, r = await metindenOneriler(tablo, getir, bugunYili);
    let okundu = r.ok;
    const satirlar = r.ok ? [...r.satirlar] : [];
    // 20-S-05: the notices the gazette's index announced (their own links), the newest two: the reader is told the year after the
    // day of publication and that day's year (a notice of December is the next year's tariff); a page that says another year gives none
    if (k.oku?.tur === "gazete") {
      const bulunan = ilanlar.filter((i) => ailenin(tablo, i.aile)).sort((x, y) => (x.gun < y.gun ? 1 : -1)).slice(0, 2);
      for (const i of bulunan) {
        try {
          const response = await getir(i.adres, { redirect: "error", signal: AbortSignal.timeout(15000) });
          if (response.status !== 200) continue;
          okundu = true;
          const metin = gazeteMetni(Buffer.from(await response.arrayBuffer()).subarray(0, 2_000_000));
          const y = Number(i.gun.slice(0, 4));
          for (const yil of new Set([y + 1, y, bugunYili])) for (const x of k.okuyucu(metin, i.adres, yil)) if (!satirlar.some((z) => adayAnahtari(z) === adayAnahtari(x))) satirlar.push(x);
        } catch { /* a notice that cannot be read now is tried at the next check */ }
      }
    }
    if (!okundu) continue;
    okunanlar.push(tablo);
    for (const x of satirlar) adaylar.push({ ...x, anahtar: adayAnahtari(x), kaynak: tablo });
  }
  return { adaylar, okunanlar };
}

/**
 * Which source watches each official table (20-S-02), for EVERY table of the program: `kaynak` is a source name or null = manual (no
 * source; a person types the figure from the official publication). `ne` says what the watching gives: figures proposed for a person
 * to approve, or only a change alert of the published document. The list is checked against the program's whole table list by a test.
 */
export const TABLO_IZLEME = {
  "yasal-faiz": { kaynak: "tcmb-sayfa", ne: "figures proposed from the TCMB public page (reeskont rate)", durum: "izleniyor" },
  "ticari-avans": { kaynak: "tcmb-sayfa", ne: "figures proposed from the TCMB public page (avans rate)", durum: "izleniyor" },
  "ttk-1530": { kaynak: null, ne: "manual: no source", durum: "elle" },
  "tufe": { kaynak: "tcmb-evds", ne: "figures proposed from TCMB EVDS (needs the administrator's free key)", durum: "izleniyor" },
  "yi-ufe": { kaynak: "tcmb-evds", ne: "figures proposed from TCMB EVDS (needs the administrator's free key)", durum: "izleniyor" },
  "tufe-ortalama": { kaynak: "tcmb-evds", ne: "figures derived from the EVDS index (needs the administrator's free key)", durum: "izleniyor" },
  "tufe-yillik": { kaynak: "tcmb-sayfa", ne: "figures proposed from the TCMB public page (and EVDS)", durum: "izleniyor" },
  "ufe-yillik": { kaynak: "tcmb-sayfa", ne: "figures proposed from the TCMB public page (and EVDS)", durum: "izleniyor" },
  "kamu-mevduat-faizi": { kaynak: null, ne: "manual: no source", durum: "elle" },
  "gecikme-zammi-donem": { kaynak: null, ne: "manual: no source", durum: "elle" },
  "adli-tatil": { kaynak: null, ne: "manual: no source (read-only in the program)", durum: "elle" },
  "resmi-tatil": { kaynak: null, ne: "manual: no source (read-only in the program)", durum: "elle" },
  "asgari-ucret": { kaynak: "csgb-asgari-ucret", ne: "period rows proposed from the ÇSGB page", durum: "izleniyor" },
  "kidem-tavani": { kaynak: "belge-kidem", ne: "period rows proposed from the Ministry's list (reader)", durum: "izleniyor" },
  "bilirkisi": { kaynak: "belge-bilirkisi", ne: "one figure proposed from the gazette notice (reader); the courts' fees are manual", durum: "izleniyor" },
  "gelir-vergisi": { kaynak: "gib-tarife", ne: "yearly rows proposed from the GİB tariff PDF", durum: "izleniyor" },
  "gelir-vergisi-ucret-disi": { kaynak: "gib-tarife", ne: "yearly rows proposed from the GİB tariff PDF", durum: "izleniyor" },
  "aaut-maktu": { kaynak: "gazete-fihristi", ne: "announced by the gazette index (Avukatlık Asgari Ücret Tarifesi); figures by hand", durum: "ilan" },
  "aaut-dilim": { kaynak: "gazete-fihristi", ne: "announced by the gazette index (Avukatlık Asgari Ücret Tarifesi); figures by hand", durum: "ilan" },
  "aaut": { kaynak: "gazete-fihristi", ne: "announced by the gazette index (Avukatlık Asgari Ücret Tarifesi); figures by hand", durum: "ilan" },
  "arabuluculuk": { kaynak: "gazete-fihristi", ne: "announced by the gazette index (Arabuluculuk Asgari Ücret Tarifesi); figures by hand", durum: "ilan" },
  "arabuluculuk-dilim": { kaynak: "belge-arabuluculuk", ne: "two minimum figures proposed from the gazette notice (reader); the brackets are manual", durum: "izleniyor" },
  "harclar": { kaynak: "gazete-fihristi", ne: "announced by the gazette index (Harçlar Kanunu Genel Tebliği); figures by hand", durum: "ilan" },
  "gider-avansi": { kaynak: "gazete-fihristi", ne: "announced by the gazette index (Gider Avansı Tarifesi); figures by hand", durum: "ilan" },
  "tanik-ucreti": { kaynak: "belge-tanik", ne: "two figures proposed from the gazette notice (reader), when the index announces it; for a lawyer to approve (the notice is issued under CMK m.61)", durum: "izleniyor" },
  "damga-vergisi": { kaynak: "belge-damga", ne: "announced by the gazette index (Damga Vergisi Kanunu Genel Tebliği); figures by hand", durum: "ilan" },
  "icra-harclari": { kaynak: "gazete-fihristi", ne: "announced by the gazette index (Harçlar Kanunu Genel Tebliği); figures by hand", durum: "ilan" },
  "gecikme-zammi": { kaynak: null, ne: "manual: no source", durum: "elle" },
  "sgk-parametreleri": { kaynak: null, ne: "manual: no source", durum: "elle" },
  "kdv-oranlari": { kaynak: null, ne: "manual: no source", durum: "elle" },
  "stopaj-oranlari": { kaynak: null, ne: "manual: no source", durum: "elle" },
  "veraset-tarifesi": { kaynak: "belge-veraset", ne: "announced by the gazette index (Veraset ve İntikal Vergisi Kanunu Genel Tebliği); figures by hand", durum: "ilan" },
  "tapu-harci": { kaynak: "gazete-fihristi", ne: "announced by the gazette index (Harçlar Kanunu Genel Tebliği); figures by hand", durum: "ilan" },
  "deger-artis-istisna": { kaynak: null, ne: "manual: no source", durum: "elle" },
  "trafik-sigorta-limitleri": { kaynak: null, ne: "manual: no source", durum: "elle" },
  "sermaye-giderleri": { kaynak: null, ne: "manual: no source", durum: "elle" },
  "sinai-mulkiyet-ucretleri": { kaynak: "gazete-fihristi", ne: "announced by the gazette index (Türk Patent ve Marka Kurumu Ücret Tarifesi); figures by hand", durum: "ilan" },
};
