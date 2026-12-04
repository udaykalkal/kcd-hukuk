// KCD aktarıcı: Drive, the calendar list and the reading copies. A member reaches only what lies under a folder the office
// bound in KLASÖRLER; the program never deletes a Drive file (silmeIstegiMi and driveIstegiDenetle guard every request).
// The pure readers (calendar and folder rows, zip, UYAP .udf) come first, the stateful part is `driveKur`.
// Moved out of aktarici.mjs unchanged (17-S-01).
import { createHash, randomBytes } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import { OFIS_ORTAMI } from "./veritabani.mjs";
import { driveOncesi, driveSonrasi, oturumDefteri, silmeIstegiMi } from "./koruma.mjs";

// ---------- documents: the office's own Drive folders only ----------

/** KLASÖRLER rows of the connection file (first row = headings) → the folders the office has bound, with their role. */
/** TAKVİMLER rows of the connection file (first row = headings) → the calendars the office bound: id, büro, role, write or not. */
export function takvimSatirlari(satirlar) {
  const bas = (satirlar[0] ?? []).map((x) => String(x).trim().toLocaleUpperCase("tr-TR"));
  const i = (...adlar) => bas.findIndex((x) => adlar.includes(x));
  const id = i("TAKVİM ID", "TAKVIM ID"), buro = i("BÜRO", "BURO"), rol = i("ROL"), yazma = i("YAZMA");
  if (id < 0) return [];
  return satirlar.slice(1).filter((r) => String(r[id] ?? "").trim().length >= 5).map((r) => ({
    id: String(r[id]).trim(),
    buro: buro >= 0 ? String(r[buro] ?? "").trim() : "",
    rol: rol >= 0 ? String(r[rol] ?? "").trim() : "",
    // a calendar is written only when the office says so in plain words: anything else is read-only
    yazma: yazma >= 0 && String(r[yazma] ?? "").trim().toLocaleUpperCase("tr-TR") === "VAR",
  }));
}

export function klasorKokleri(satirlar) {
  const bas = (satirlar[0] ?? []).map((x) => String(x).trim().toLocaleUpperCase("tr-TR"));
  const i = (...adlar) => bas.findIndex((x) => adlar.includes(x));
  const rol = i("ROL"), buro = i("BÜRO", "BURO"), id = i("KLASÖR ID", "KLASOR ID"), ad = i("AD BAĞLANDIĞI ANDA", "AD BAGLANDIGI ANDA"), yazma = i("YAZMA");
  if (id < 0) return [];
  return satirlar.slice(1).filter((r) => /^[A-Za-z0-9_-]{10,}$/.test(String(r[id] ?? "").trim())).map((r) => ({
    id: String(r[id]).trim(),
    rol: rol >= 0 ? String(r[rol] ?? "").trim() : "",
    buro: buro >= 0 ? String(r[buro] ?? "").trim() : "",
    ad: ad >= 0 ? String(r[ad] ?? "").trim() : "",
    // closed by default (audit R-01): a folder is written only when the office says so in plain words; blank or odd = read only
    yazma: yazma >= 0 && ["VAR", "EVET"].includes(String(r[yazma] ?? "").trim().toLocaleUpperCase("tr-TR")),
  }));
}

/** Limits on an archive that is read (audit R-02: a few KB can inflate to gigabytes and freeze the one instance). */
export const ZIP_AZAMI_CIKTI = 20_000_000;
export const ZIP_AZAMI_TOPLAM = 50_000_000;
export const ZIP_AZAMI_GIRIS = 1000;

/**
 * One named entry of a zip archive (a UYAP .udf is one), or null. Stored and deflated entries only. An archive is refused
 * whole (null) when it has too many entries, declares more than the caps allow, has a name that climbs out of its folder
 * or hides a path (`..`, a leading `/`, a backslash, a NUL), or when the entry inflates past the cap whatever it declared.
 */
export function zipOku(tampon, ad) {
  const b = Buffer.from(tampon);
  let son = -1;
  for (let i = b.length - 22; i >= 0 && i >= b.length - 66000; i--) if (b.readUInt32LE(i) === 0x06054b50) { son = i; break; }
  if (son < 0) return null;
  const adet = b.readUInt16LE(son + 10);
  if (adet > ZIP_AZAMI_GIRIS) return null;
  let k = b.readUInt32LE(son + 16);
  let toplam = 0;
  let hedef = null;
  for (let n = 0; n < adet && k + 46 <= b.length; n++) {
    if (b.readUInt32LE(k) !== 0x02014b50) return null;
    const yontem = b.readUInt16LE(k + 10), boyut = b.readUInt32LE(k + 20), acik = b.readUInt32LE(k + 24), adUz = b.readUInt16LE(k + 28), ekUz = b.readUInt16LE(k + 30), yorumUz = b.readUInt16LE(k + 32), yerel = b.readUInt32LE(k + 42);
    if (k + 46 + adUz > b.length) return null;
    const adi = b.toString("utf8", k + 46, k + 46 + adUz);
    if (/(^|[\\/])\.\.([\\/]|$)|^[\\/]|\\|\u0000/.test(adi)) return null;
    toplam += acik;
    if (toplam > ZIP_AZAMI_TOPLAM) return null;
    if (adi === ad && hedef === null) hedef = { yontem, boyut, acik, yerel };
    k += 46 + adUz + ekUz + yorumUz;
  }
  if (hedef === null || hedef.acik > ZIP_AZAMI_CIKTI || hedef.yerel + 30 > b.length) return null;
  const bas = hedef.yerel + 30 + b.readUInt16LE(hedef.yerel + 26) + b.readUInt16LE(hedef.yerel + 28);
  if (bas > b.length || bas + hedef.boyut > b.length) return null;
  const veri = b.subarray(bas, bas + hedef.boyut);
  try {
    // the output cap holds even when the header lies about the size: inflating stops at the cap and throws
    return hedef.yontem === 0 ? (veri.length > ZIP_AZAMI_CIKTI ? null : Buffer.from(veri)) : hedef.yontem === 8 ? inflateRawSync(veri, { maxOutputLength: ZIP_AZAMI_CIKTI }) : null;
  } catch {
    return null;
  }
}

/** The readable text of a UYAP document (.udf): the text block of its content.xml. */
export function udfMetni(tampon) {
  const x = zipOku(tampon, "content.xml")?.toString("utf8");
  if (!x) return "";
  const c = /<content>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/content>/.exec(x);
  return (c ? c[1].replaceAll("]]><![CDATA[", "") : x.replace(/<[^>]+>/g, " ")).replace(/\u0000/g, "").trim();
}

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const wordMu = (ad, mime) => /\.docx$/i.test(ad) || mime === DOCX_MIME;
const xmlHarf = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|lt|gt|quot|apos|amp);/gi, (h, a) => {
  if (a[0] !== "#") return { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" }[a.toLowerCase()] ?? h;
  const n = Number.parseInt(a.slice(a[1] === "x" || a[1] === "X" ? 2 : 1), a[1] === "x" || a[1] === "X" ? 16 : 10);
  return n <= 0x10ffff ? String.fromCodePoint(n) : h;
});

/**
 * The numbers of the lists the page writes into Word files (abstract lists named "KCD"), counted back for reading as the
 * page does (`src/servis/wordNumara.ts`; a test of the page holds the two together). Gives each paragraph its prefix:
 * "" without numbering, null for numbering of another kind.
 */
function kcdSayaci(numaralama) {
  const soyut = new Map();
  for (const m of numaralama.matchAll(/<w:abstractNum\b[^>]*w:abstractNumId="(\d+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g)) {
    if (!m[2].includes('<w:name w:val="KCD"/>')) continue;
    const l = { madde: [], bas: [], sonraki: [] };
    for (const d of m[2].matchAll(/<w:lvl\b[^>]*w:ilvl="(\d)"[^>]*>([\s\S]*?)<\/w:lvl>/g)) {
      const g = Number(d[1]);
      l.madde[g] = /<w:numFmt w:val="bullet"\/>/.test(d[2]);
      l.bas[g] = Number(/<w:start w:val="(\d+)"\/>/.exec(d[2])?.[1] ?? 1);
    }
    l.sonraki = [...l.bas];
    soyut.set(m[1], l);
  }
  const liste = new Map(Array.from(numaralama.matchAll(/<w:num\b[^>]*w:numId="(\d+)"[^>]*>\s*<w:abstractNumId w:val="(\d+)"\/>/g), (m) => [m[1], soyut.get(m[2])]));
  return (paragraf) => {
    if (!paragraf.includes("<w:numPr")) return "";
    const m = /<w:numPr>\s*<w:ilvl w:val="(\d)"\/>\s*<w:numId w:val="(\d+)"\/>/.exec(paragraf);
    const l = m ? liste.get(m[2]) : undefined;
    const g = Number(m?.[1]);
    if (!l || l.bas[g] === undefined) return null;
    const sayi = l.sonraki[g];
    l.sonraki[g] = sayi + 1;
    for (let k = g + 1; k < l.bas.length; k++) l.sonraki[k] = l.bas[k];
    return l.madde[g] ? "•" : `${sayi}.`;
  };
}

/** The text of the paragraphs of one Word part, one line each: runs, tabs and line breaks in the order they stand. */
function wordSatirlari(xml, onek = () => "") {
  const x = xml
    .replace(/<w:tabs\b[^>]*>[\s\S]*?<\/w:tabs>/g, "") // tab stops of the ruler, not tabs of the text
    .replace(/<mc:Fallback\b[^>]*>[\s\S]*?<\/mc:Fallback>/g, "") // the same text box a second time, for old readers
    .replace(/<w:moveFrom\b[^>]*(?<!\/)>[\s\S]*?<\/w:moveFrom>/g, ""); // a moved passage is read where it went
  return x
    .split("</w:p>")
    .map((p) => {
      const no = onek(p) ?? "";
      const yazi = [...p.matchAll(/<w:t(?:\s[^>]*)?(?<!\/)>([^<]*)<\/w:t>|<w:(tab|br|cr|noBreakHyphen)(?:\s[^>]*)?\/>/g)].map((m) => (m[2] === undefined ? xmlHarf(m[1]) : m[2] === "tab" ? "\t" : m[2] === "noBreakHyphen" ? "-" : "\n")).join("").trim();
      return no && yazi ? `${no}\t${yazi}` : yazi;
    })
    .filter(Boolean);
}

/** True when Word draws numbers or bullets that cannot be counted back (another program's lists, or lists through a style). */
function wordNumarali(belge, stiller, numaralama) {
  if (belge.includes("<w:numPr")) {
    const say = kcdSayaci(numaralama);
    if (belge.split("</w:p>").some((p) => say(p) === null)) return true;
  }
  const numarali = new Set([...stiller.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*(?<!\/)>([\s\S]*?)<\/w:style>/g)].filter((m) => m[2].includes("<w:numPr")).map((m) => m[1]));
  return numarali.size > 0 && [...belge.matchAll(/<w:pStyle\s+w:val="([^"]+)"/g)].some((m) => numarali.has(m[1]));
}

/**
 * The readable text of a Word file (.docx), read here without making a copy in Drive. "" when it cannot be read faithfully
 * (broken, no text, or numbering Word draws itself): Drive then converts it as before.
 */
export function docxMetni(tampon) {
  const parca = (ad) => zipOku(tampon, ad)?.toString("utf8") ?? "";
  const belge = parca("word/document.xml");
  const numaralama = parca("word/numbering.xml");
  if (!belge || wordNumarali(belge, parca("word/styles.xml"), numaralama)) return "";
  const govde = wordSatirlari(belge, kcdSayaci(numaralama)).join("\n");
  const dipnotlar = ["word/footnotes.xml", "word/endnotes.xml"].flatMap((ad) => wordSatirlari(parca(ad)));
  return `${govde}${govde && dipnotlar.length ? `\n\nDipnotlar:\n${dipnotlar.join("\n")}` : ""}`.replace(/\u0000/g, "").trim();
}

/**
 * The bound folders a member may browse, read and save into. The office's private income folder, its backups and the
 * program's own folder are bound in KLASÖRLER too, but they are not places to pick a case document from.
 */
export const BELGE_ROLLERI = ["müvekkil kökü", "arabuluculuk kökü", "uygulama şablonları", "UYAP gelen", "dosyasız çalışmalar"];

export const GDOC = "application/vnd.google-apps.document";
export const KLASOR = "application/vnd.google-apps.folder";
export const METIN_SINIRI = 300_000;
/** How much of a longer document's END is kept: a ruling, signatures and the last petitions stand there. */
const METIN_SONU = 80_000;
const ORTA_YOK = "\n\n[… belge çok uzun: ortasındaki bölüm okunmadı …]\n\n";
/** A longer document keeps its beginning and its end; what is missing is marked in the middle (2.22.4: the end used to be cut off). */
export const metinSinirla = (metin) => (metin.length <= METIN_SINIRI ? metin : metin.slice(0, METIN_SINIRI - METIN_SONU - ORTA_YOK.length) + ORTA_YOK + metin.slice(-METIN_SONU));
export const DOSYA_SINIRI = 25_000_000;

/** What the Drive part needs from the relay: the way out (`getir`), the settings, the table store and the office access token. */
export function driveKur({ getir, ayar, tabloDepo, erisimAl }) {
  // ---- Drive, scoped: a member reaches only what lies under a folder the office bound in KLASÖRLER ----
  const DRIVE = "https://www.googleapis.com/drive/v3/files";
  let kokler = null; // { liste, bitis }
  const ustMap = new Map(); // file or folder id → { ad, mime, ust: parent id | null, boyut, degisti }
  // never more than 20 000 entries and never older than ten minutes: a file moved out of a bound folder stops counting as inside (audit R-15)
  const ust = {
    has: (id) => ustMap.has(id) && ustMap.get(id).bitis > Date.now(),
    get: (id) => (ust.has(id) ? ustMap.get(id).b : undefined),
    set: (id, b) => {
      if (ustMap.size >= 20_000) for (const k of [...ustMap.keys()].slice(0, 2000)) ustMap.delete(k);
      ustMap.set(id, { b, bitis: Date.now() + 600_000 });
    },
  };
  const oturumlar = oturumDefteri();
  const driveIste = async (adres, init = {}) => {
    // SAFETY RULE (owner, 24.11.2026): the program can never delete a file. No request that deletes or trashes anything
    // in Drive leaves this relay, whoever asks and for whatever reason.
    if (silmeIstegiMi(adres, init)) throw { kod: "silme_yasak" };
    // audit R-04: only the shapes the program really uses leave (no move, share, overwrite, trash by any spelling); the bytes of a
    // new upload go only into a session address Google itself just gave this relay (2.19.2)
    const izin = driveOncesi(adres, init, oturumlar);
    if (!izin.ok) throw { kod: izin.kod };
    const t = await erisimAl();
    if (!t) throw { kod: "giris_yok" };
    // a hung Google connection must not hold a request for ever (audit R-15)
    const y = await getir(adres, { signal: AbortSignal.timeout(30_000), ...init, headers: { authorization: `Bearer ${t}`, ...(init.headers ?? {}) } });
    driveSonrasi(adres, init, y, oturumlar);
    return y;
  };
  /** The rows of one tab of the office's settings workbook, from the database; null when they cannot be read. */
  async function ayarSekmesi(aralik) {
    const a = ayar();
    const r = await tabloDepo.okuCok(a.dbOrtam ?? OFIS_ORTAMI, a.baglanti, [aralik]).catch(() => null);
    return r?.ok ? (r.degerler?.[0] ?? []) : null;
  }
  async function koklerAl() {
    if (kokler && kokler.bitis > Date.now()) return kokler.liste;
    if (!ayar().baglanti) return [];
    const satirlar = await ayarSekmesi("'KLASÖRLER'!A1:Z200");
    if (!satirlar) return kokler?.liste ?? [];
    const rol = (x) => x.toLocaleLowerCase("tr-TR");
    const hepsiK = klasorKokleri(satirlar);
    kokler = { hepsi: hepsiK, liste: hepsiK.filter((k) => BELGE_ROLLERI.some((r) => rol(r) === rol(k.rol))), uygulama: hepsiK.find((k) => rol(k.rol) === "uygulama" && k.yazma)?.id ?? null, bitis: Date.now() + 300_000 };
    return kokler.liste;
  }
  let takvimKaydi = null; // { liste, bitis }
  let takvimNesli = 0; // moves on when TAKVİMLER is written, so a read begun before the write is not kept
  async function takvimlerAl() {
    if (takvimKaydi && takvimKaydi.bitis > Date.now()) return takvimKaydi.liste;
    if (!ayar().baglanti) return [];
    const nesil = takvimNesli;
    const satirlar = await ayarSekmesi("'TAKVİMLER'!A1:Z50");
    if (!satirlar) return takvimKaydi?.liste ?? [];
    const liste = takvimSatirlari(satirlar);
    if (nesil === takvimNesli) takvimKaydi = { liste, bitis: Date.now() + 300_000 };
    return liste;
  }
  const takvimleriUnut = () => {
    takvimNesli += 1;
    takvimKaydi = null;
  };
  /**
   * The office's backup folders: the writable "yedekler" rows of KLASÖRLER. Only while the database holds no settings at
   * all (lost, being brought back) the folder the host names (KCD_YEDEK_KLASORU) stands in.
   */
  async function yedekKlasorleri() {
    await koklerAl();
    const bagli = (kokler?.hepsi ?? []).filter((k) => k.rol.toLocaleLowerCase("tr-TR") === "yedekler" && k.yazma).map((k) => k.id);
    if (bagli.length) return bagli;
    const a = ayar();
    if (!a.yedekKlasoru || !a.baglanti) return [];
    const r = await tabloDepo.okuCok(a.dbOrtam ?? OFIS_ORTAMI, a.baglanti, ["'KLASÖRLER'!A1"]).catch(() => null);
    return r?.kod === "dosya_yok" ? [a.yedekKlasoru] : [];
  }
  const yolda = new Map();
  function bilgiAl(id) {
    if (ust.has(id)) return Promise.resolve(ust.get(id));
    if (!yolda.has(id)) yolda.set(id, bilgiGetir(id).finally(() => yolda.delete(id)));
    return yolda.get(id);
  }
  async function bilgiGetir(id) {
    const y = await driveIste(`${DRIVE}/${encodeURIComponent(id)}?fields=id,name,mimeType,parents,size,modifiedTime,trashed&supportsAllDrives=true`);
    if (y.status !== 200) return null;
    const g = await y.json();
    if (g.trashed) return null;
    const b = { ad: g.name ?? "", mime: g.mimeType ?? "", ust: Array.isArray(g.parents) ? (g.parents[0] ?? null) : null, boyut: Number(g.size ?? 0), degisti: g.modifiedTime ?? "" };
    ust.set(id, b);
    return b;
  }
  /** The bound folder this id lies under (itself included), found by walking up; null = outside the office's folders. */
  async function kokuBul(id) {
    const liste = await koklerAl();
    let simdiki = id;
    for (let n = 0; n < 16 && simdiki; n++) {
      const kok = liste.find((k) => k.id === simdiki);
      if (kok) return kok;
      simdiki = (await bilgiAl(simdiki))?.ust ?? null;
    }
    return null;
  }
  const ogeYap = (f) => ({ id: f.id, ad: f.name ?? "", tur: f.mimeType === KLASOR ? "klasor" : "dosya", mime: f.mimeType ?? "", boyut: Number(f.size ?? 0), degisti: f.modifiedTime ?? "" });
  const tirnak = (x) => String(x).replace(/\\/g, "\\\\").replace(/'/g, "\\'");

  /** The folder where converted reading copies are kept: "okuma önbelleği" in the office's application folder, made once. */
  let onbellekId = null;
  // what is being made right now, by name: the program deletes nothing, so a second copy or folder made by a read that
  // overlapped the first would stay in the office's Drive for good
  const yapimda = new Map();
  function birKez(ad, yap) {
    if (!yapimda.has(ad)) yapimda.set(ad, yap().finally(() => yapimda.delete(ad)));
    return yapimda.get(ad);
  }
  const okumaOnbellegi = () => (onbellekId ? Promise.resolve(onbellekId) : birKez("", onbellekBul));
  async function onbellekBul() {
    await koklerAl();
    // no application folder bound: nothing is created, least of all in the personal Drive root (the program never deletes, so it would stay there)
    const ebeveyn = kokler?.uygulama;
    if (!ebeveyn) throw { kod: "klasor_yok" };
    const isim = "KCD Hukuk · okuma önbelleği";
    const q = `'${ebeveyn}' in parents and name = '${tirnak(isim)}' and mimeType = '${KLASOR}' and trashed = false`;
    const v = await driveIste(`${DRIVE}?q=${encodeURIComponent(q)}&fields=${encodeURIComponent("files(id)")}&pageSize=1&supportsAllDrives=true&includeItemsFromAllDrives=true`);
    const var_ = v.status === 200 ? ((await v.json()).files ?? [])[0] : null;
    if (var_) return (onbellekId = var_.id);
    const y = await driveIste(`${DRIVE}?fields=id&supportsAllDrives=true`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: isim, mimeType: KLASOR, parents: [ebeveyn] }) });
    if (y.status !== 200) throw { kod: "baglanti_yok" };
    return (onbellekId = (await y.json()).id);
  }

  /** The kept copy of this name, made by `yap` only when there is none. Reads that overlap share the one being made. */
  const okumaKopyasi = (onbellek, adi, yap) =>
    birKez(adi, async () => {
      const q = `'${onbellek}' in parents and name = '${tirnak(adi)}' and trashed = false`;
      const v = await driveIste(`${DRIVE}?q=${encodeURIComponent(q)}&fields=${encodeURIComponent("files(id)")}&pageSize=1&supportsAllDrives=true&includeItemsFromAllDrives=true`);
      return (v.status === 200 ? ((await v.json()).files ?? [])[0]?.id : null) ?? (await yap());
    });

  async function gdocMetni(gid) {
    const y = await driveIste(`${DRIVE}/${encodeURIComponent(gid)}/export?mimeType=${encodeURIComponent("text/plain")}`);
    return y.status === 200 ? await y.text() : "";
  }

  /**
   * The text of a file sent from the lawyer's computer (not yet in Drive): a UYAP .udf, a Word file and plain text are read
   * here; a PDF, a scan or a Word file that cannot be read faithfully (`docxMetni`) is converted by Drive once and the converted copy is KEPT in the reading cache under the file's own
   * fingerprint (nothing is ever deleted; the same file is read at once the next time).
   */
  async function yuklemedenMetin(bayt, ad, mime) {
    if (bayt.length > DOSYA_SINIRI) throw { kod: "buyuk" };
    let metin = "";
    if (/\.udf$/i.test(ad)) metin = udfMetni(bayt);
    else if (/^text\//.test(mime) || /\.txt$/i.test(ad)) metin = bayt.toString("utf8");
    else if (wordMu(ad, mime)) metin = docxMetni(bayt);
    if (!metin && !/\.(udf|txt)$/i.test(ad) && !/^text\//.test(mime)) {
      const onbellek = await okumaOnbellegi();
      const adi = `okuma yukleme ${createHash("sha256").update(bayt).digest("hex")}`;
      const kopya = await okumaKopyasi(onbellek, adi, async () => {
        const sinir = `kcd${randomBytes(12).toString("hex")}`;
        const govde = Buffer.concat([
          Buffer.from(`--${sinir}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: adi, mimeType: GDOC, parents: [onbellek] })}\r\n--${sinir}\r\nContent-Type: ${/^[\w.+-]+\/[\w.+-]+$/.test(mime) ? mime : "application/octet-stream"}\r\n\r\n`, "utf8"),
          bayt,
          Buffer.from(`\r\n--${sinir}--`, "utf8"),
        ]);
        const y = await driveIste("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&ocrLanguage=tr&fields=id&supportsAllDrives=true", { method: "POST", headers: { "content-type": `multipart/related; boundary=${sinir}` }, body: govde });
        return y.status === 200 ? (await y.json()).id : null;
      });
      if (kopya) metin = await gdocMetni(kopya);
    }
    metin = metin.replace(/^﻿/, "").replace(/\u0000/g, "").trim();
    if (!metin) throw { kod: "okunamadi" };
    return metin;
  }

  /** The text of one file. PDFs, scans and Word files that cannot be read here are read from a converted copy kept in the reading cache. */
  async function metinOku(id) {
    const b = await bilgiAl(id);
    if (!b || !(await kokuBul(id))) throw { kod: "izin_yok" };
    if (b.mime === KLASOR) throw { kod: "okunamadi" };
    if (b.boyut > DOSYA_SINIRI) throw { kod: "buyuk" };
    const disa = gdocMetni;
    let metin = "";
    if (b.mime === GDOC) metin = await disa(id);
    else if (/\.udf$/i.test(b.ad)) {
      const y = await driveIste(`${DRIVE}/${encodeURIComponent(id)}?alt=media`);
      if (y.status === 200) metin = udfMetni(Buffer.from(await y.arrayBuffer()));
    } else if (b.mime.startsWith("text/")) {
      const y = await driveIste(`${DRIVE}/${encodeURIComponent(id)}?alt=media`);
      if (y.status === 200) metin = await y.text();
    } else if (wordMu(b.ad, b.mime)) {
      const y = await driveIste(`${DRIVE}/${encodeURIComponent(id)}?alt=media`);
      if (y.status === 200) metin = docxMetni(Buffer.from(await y.arrayBuffer()));
    }
    if (!metin && b.mime !== GDOC && !/\.udf$/i.test(b.ad) && !b.mime.startsWith("text/")) {
      // Drive reads a PDF, a Word file or a scan by converting a copy. That copy is KEPT in the office's own reading
      // cache (nothing is ever deleted): the same file is then read at once the next time.
      const onbellek = await okumaOnbellegi();
      const adi = `okuma ${id} ${b.degisti || "0"}`;
      const kopya = await okumaKopyasi(onbellek, adi, async () => {
        const k = await driveIste(`${DRIVE}/${encodeURIComponent(id)}/copy?ocrLanguage=tr&fields=id&supportsAllDrives=true`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: adi, mimeType: GDOC, parents: [onbellek] }) });
        return k.status === 200 ? (await k.json()).id : null;
      });
      if (kopya) metin = await disa(kopya);
    }
    metin = metin.replace(/^\uFEFF/, "").trim();
    if (!metin) throw { kod: "okunamadi" };
    return { id, ad: b.ad, metin: metinSinirla(metin), kisaltildi: metin.length > METIN_SINIRI };
  }
  /** The file itself, as it is, for a protected template: only a Word or UYAP file under a bound folder. It is read; nothing is copied or changed. */
  async function baytOku(id) {
    const b = await bilgiAl(id);
    if (!b || !(await kokuBul(id))) throw { kod: "izin_yok" };
    if (b.mime === KLASOR || b.mime === GDOC || !(/\.udf$/i.test(b.ad) || wordMu(b.ad, b.mime))) throw { kod: "okunamadi" };
    if (b.boyut > DOSYA_SINIRI) throw { kod: "buyuk" };
    const y = await driveIste(`${DRIVE}/${encodeURIComponent(id)}?alt=media`);
    if (y.status !== 200) throw { kod: "baglanti_yok" };
    const bayt = Buffer.from(await y.arrayBuffer());
    if (bayt.length > DOSYA_SINIRI) throw { kod: "buyuk" };
    return bayt;
  }
  return { DRIVE, ust, driveIste, koklerAl, koklerUnut: () => { kokler = null; }, takvimlerAl, takvimleriUnut, yedekKlasorleri, bilgiAl, kokuBul, ogeYap, tirnak, yuklemedenMetin, metinOku, baytOku };
}
