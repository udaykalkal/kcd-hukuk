#!/usr/bin/env node
// KCD aktarıcı (relay): serves the page, keeps the office records in the database (tabloDeposu.mjs) and reaches Drive and
// Calendar with the office account's access. On disk: the office sign-in (veri/jeton.json) and settings (veri/ayar.json).
// docs/KARARLAR.md Y-48. Run: node hizmet/aktarici/aktarici.mjs
import { modelProfili } from "./modelProfili.mjs";
import { createServer } from "node:http";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { gzipSync, inflateRawSync } from "node:zlib";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { lookup as dnsAra } from "node:dns/promises";
import { fileURLToPath } from "node:url";
import { OFIS_ORTAMI, ORTAMLAR, veritabaniKapisi } from "./veritabani.mjs";
import { beklenenOzeti, tabloDeposu, tabloIstegi, yanitDurumu } from "./tabloDeposu.mjs";
import { yedekDrive, yedekHizmeti } from "./yedek.mjs";
import { klasorBagla } from "./klasorBagla.mjs";

export { beklenenOzeti };
import { ictihatUyku } from "./ictihatUyku.mjs";
import { acikNumara } from "./numaraDenetimi.mjs";
import { yayinKurallari, yayinlariKontrol } from "./yayinIzleme.mjs";
import { oranDeposu } from "./oranDeposu.mjs";
import { hesapGazeteleri } from "./hesapGazete.mjs";
import { hesapDayanaklariniKontrol, gibTarifeOnerileri } from "./hesapDayanaklari.mjs";
import { asgariGetir } from "./asgariKaynak.mjs";
import { SAYFADAN_OKUNAN, endeksSerileri, oranlariGetir, sayfalariGetir, yeniOneriler } from "./resmiOran.mjs";
import { sayfaYaniti } from "./sayfaOnbellek.mjs";
import { GUVENLIK_BASLIKLARI, baglantiDuzenlemesiDenetle, baglantiYazimlariDenetle, driveIstegiDenetle, kotaKur, silmeIstegiMi, tabanDogrula, takvimIstegiHazirla } from "./koruma.mjs";

export { silmeIstegiMi };

const BURASI = dirname(fileURLToPath(import.meta.url));
const VERI = process.env.KCD_AKTARICI_VERI ?? join(BURASI, "veri");
const SAYFA = process.env.KCD_AKTARICI_SAYFA ?? join(BURASI, "..", "..", "dist", "index.html");
const SIMGE = process.env.KCD_AKTARICI_SIMGE ?? join(BURASI, "simge");

/** What lets a browser "install" the page as an app: its own window and an icon on the desktop, dock or home screen. */
export const KURULUM_BILDIRIMI = {
  name: "KCD Hukuk",
  short_name: "KCD Hukuk",
  lang: "tr",
  start_url: "/",
  scope: "/",
  display: "standalone",
  background_color: "#f6f5f2",
  theme_color: "#141b2d",
  icons: [
    { src: "/simge-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
    { src: "/simge-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
  ],
};
const KURULUM_BASLIGI = `<link rel="manifest" href="/kurulum.webmanifest"><link rel="apple-touch-icon" href="/simge-180.png"><link rel="icon" href="/simge-192.png"><meta name="theme-color" content="#141b2d"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="KCD Hukuk">`;
/** Puts the install tags into a page's head. The built page itself stays untouched, so it also runs where there is no relay. */
export const kurulumEkle = (html) => (html.includes("</head>") ? html.replace("</head>", `${KURULUM_BASLIGI}</head>`) : html.replace("<body", `${KURULUM_BASLIGI}<body`));
const PORT = Number(process.env.PORT ?? process.env.KCD_AKTARICI_PORT ?? 8787);
const KOK = "/aktarici";
/** The backup routes under `db/tablo/`: a yönetici's, by POST (yedek.mjs). */
const YEDEK_ISLERI = new Set(["yedek", "yedek-durum", "yedek-liste", "yedek-indir", "geri-yukle", "bakim"]);

/** The office approval also asks for the account's identity, so the relay can check WHICH Google account was approved (audit R-11). */
export const OFIS_KAPSAMLARI_EK = ["openid", "email"];

export const KAPSAMLAR = [
  "https://www.googleapis.com/auth/drive",
  "https://www.googleapis.com/auth/calendar.events",
];

// ---------- write lock (PLAN 4a.3) ----------
// Cloud Run runs ONE instance of the relay (max instances = 1), so a lock in this process is enough. A second instance
// would need a lock kept in Firestore instead; until then the instance count must stay at one.

/** One writer at a time per key: the next call starts when the one before has ended, however it ended. */
export function kilitKur() {
  const son = new Map();
  return async function kilitli(anahtar, is) {
    const onceki = son.get(anahtar) ?? Promise.resolve();
    let birak;
    const bu = new Promise((r) => (birak = r));
    const kuyruk = onceki.then(() => bu);
    son.set(anahtar, kuyruk);
    await onceki;
    try {
      return await is();
    } finally {
      birak();
      if (son.get(anahtar) === kuyruk) son.delete(anahtar);
    }
  };
}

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

/**
 * The bound folders a member may browse, read and save into. The office's private income folder, its backups and the
 * program's own folder are bound in KLASÖRLER too, but they are not places to pick a case document from.
 */
export const BELGE_ROLLERI = ["müvekkil kökü", "arabuluculuk kökü", "uygulama şablonları", "UYAP gelen", "dosyasız çalışmalar"];

const GDOC = "application/vnd.google-apps.document";
const KLASOR = "application/vnd.google-apps.folder";
const METIN_SINIRI = 300_000;
const DOSYA_SINIRI = 25_000_000;

/** A write must come from this page itself, never from another site open in the same browser. */
export function kaynakUygun(yontem, origin, kendi) {
  if (yontem === "GET" || yontem === "HEAD") return !origin || origin === kendi;
  return origin === kendi;
}

const b64 = (s) => Buffer.from(s).toString("base64url");

/** Session lifetime (audit R-07): 12 hours from sign-in at the most, and 2 hours without a request; activity renews the idle part at most every 5 minutes. */
export const OTURUM_MUTLAK_MS = 12 * 3600 * 1000;
export const OTURUM_BOSTA_MS = 2 * 3600 * 1000;
export const OTURUM_YENILEME_ARASI_MS = 5 * 60 * 1000;
/** The sign-in flow (OAuth state) is good for ten minutes, and at most this many flows wait at once (audit R-06). */
export const DURUM_OMRU_MS = 10 * 60 * 1000;
export const DURUM_AZAMI = 1000;

/**
 * The sign-in cookie: who it is and until when, signed with the relay's own secret. Nobody can make one without it.
 * `ek` may carry `i` (issued at), `g` (idle limit) and `s` (the session's own id, so one session can be ended).
 */
export function oturumImzala(sir, eposta, bitis, ek = {}) {
  const govde = b64(JSON.stringify({ e: eposta, b: bitis, ...ek }));
  return `${govde}.${createHmac("sha256", sir).update(govde).digest("base64url")}`;
}

/** What a valid, unexpired cookie says ({ e, b, g?, i?, s? }), else null. A cookie with an idle limit (`g`) that has passed is expired. */
export function oturumAyrinti(sir, cerez, simdi) {
  const [govde, imza] = String(cerez ?? "").split(".");
  if (!govde || !imza || !sir) return null;
  const beklenen = createHmac("sha256", sir).update(govde).digest();
  let gelen;
  try {
    gelen = Buffer.from(imza, "base64url");
  } catch {
    return null;
  }
  if (gelen.length !== beklenen.length || !timingSafeEqual(gelen, beklenen)) return null;
  try {
    const o = JSON.parse(Buffer.from(govde, "base64url").toString("utf8"));
    if (typeof o.e !== "string" || typeof o.b !== "number" || o.b <= simdi) return null;
    if (o.g !== undefined && !(typeof o.g === "number" && o.g > simdi)) return null;
    return o;
  } catch {
    return null;
  }
}

/** The e-mail in a valid, unexpired cookie, else null. */
export function oturumOku(sir, cerez, simdi) {
  return oturumAyrinti(sir, cerez, simdi)?.e ?? null;
}

const kucuk = (s) => String(s ?? "").trim().toLowerCase();

/** EKİP rows (first row = headings) → the e-mails of the active members. A row is active unless AKTİF starts with H. */
export function ekipEpostalari(satirlar) {
  const bas = (satirlar[0] ?? []).map((x) => String(x).trim().toLocaleUpperCase("tr-TR"));
  const e = bas.findIndex((x) => x === "E-POSTA" || x === "E POSTA");
  const a = bas.findIndex((x) => x === "AKTİF" || x === "AKTIF");
  if (e < 0) return [];
  return satirlar.slice(1).filter((r) => kucuk(r[e]) && !(a >= 0 && kucuk(r[a]).startsWith("h"))).map((r) => kucuk(r[e]));
}

/**
 * The e-mails of the active team members: the EKİP tab of the settings workbook in the office database. Null when the
 * database cannot answer (nothing imported yet, an error): then only a yönetici may sign in and nobody is signed out.
 */
export async function ekipListesi({ ortam = OFIS_ORTAMI, baglanti, depo }) {
  const r = await depo.okuCok(ortam, baglanti, ["'EKİP'!A1:Z300"]).catch(() => null);
  return r?.ok && Array.isArray(r.degerler?.[0]) ? ekipEpostalari(r.degerler[0]) : null;
}

function cerezOku(baslik, ad) {
  for (const p of String(baslik ?? "").split(";")) {
    const [k, ...v] = p.trim().split("=");
    if (k === ad) return v.join("=");
  }
  return null;
}

/** The sign-in sheet's look: the app's own tokens (Gökyüzü), light and dark, fluid text, one card on the canvas like the app's pop-ups. */
const GIRIS_BICIMI = `<style>
:root{color-scheme:light dark;--canvas:light-dark(#F2F2F7,#000);--surface:light-dark(#FFF,#1C1C1E);--ink:light-dark(#000,#FFF);--ink-3:light-dark(#636366,#AEAEB2);--line:light-dark(rgba(60,60,67,.2),rgba(84,84,88,.6));--accent:light-dark(#0040DD,#409CFF);--accent-solid:light-dark(#006CF7,#0A84FF);--on-accent:light-dark(#FFF,#000)}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:1rem;background:var(--canvas);color:var(--ink);font:400 clamp(.9375rem,.86rem + .3vw,1.0625rem)/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display","Helvetica Neue",sans-serif;-webkit-text-size-adjust:100%}
main{width:100%;max-width:24rem;padding:2rem 1.5rem 1.5rem;text-align:center;background:var(--surface);border-radius:16px;box-shadow:0 1px 2px light-dark(rgba(0,0,0,.07),transparent),0 12px 40px light-dark(rgba(0,0,0,.08),rgba(0,0,0,.5));border:.5px solid var(--line)}
img{border-radius:16px;display:block;margin:0 auto .9rem}
h1{font-size:clamp(1.375rem,1.2rem + .6vw,1.75rem);font-weight:700;letter-spacing:.011em;margin:0 0 .4rem}
p{margin:0}
.not{color:var(--ink-3);margin-bottom:1.5rem}
.dugme{display:flex;align-items:center;justify-content:center;min-height:2.75rem;padding:.6rem 1.25rem;border-radius:10px;background:var(--accent-solid);color:var(--on-accent);font-weight:600;text-decoration:none}
.dugme:hover{filter:brightness(.94)}
.dugme:focus-visible,a:focus-visible{outline:3px solid color-mix(in srgb,var(--accent-solid) 45%,transparent);outline-offset:2px}
.alt{margin-top:1.5rem;font-size:.8125rem;color:var(--ink-3)}
.alt a{color:var(--ink-3);text-decoration:none}
.alt a:hover,.alt button:hover{text-decoration:underline}
.alt form{display:inline;margin:0}
.alt button{all:unset;cursor:pointer;color:var(--ink-3)}
.alt button:focus-visible{outline:3px solid color-mix(in srgb,var(--accent-solid) 45%,transparent);outline-offset:2px}
</style>`;

const SAYFA_KABUGU = (ileti, dugme) =>
  `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KCD Hukuk</title>${GIRIS_BICIMI}
<body><main><img src="/simge-192.png" alt="" width="72" height="72"><h1>KCD Hukuk</h1>
<p class="not">${ileti}</p>${dugme}
<div class="alt"><form method="post" action="/aktarici/oturum/cikis"><button type="submit">Başka hesapla giriş yap</button></form> · <a href="/gizlilik">Gizlilik</a></div></main></body></html>`;
const DUGME = (adres, metin) => `<a class="dugme" href="${adres}">${metin}</a>`;

/** The yönetici's page for linking the program's own Drive folders again (klasorBagla.mjs). */
const KACIS = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KLASOR_DURUMU = { tamam: "yerinde", copte: "ÇÖP KUTUSUNDA", yok: "BULUNAMADI", bagli_degil: "bağlı değil" };
const KLASOR_NEDENI = {
  rol_gecersiz: "Bu klasör buradan bağlanmaz.",
  adres_gecersiz: "Drive klasör bağlantısı anlaşılamadı.",
  klasor_yok: "Klasör bulunamadı.",
  klasor_degil: "Bu bir klasör değil.",
  klasor_copte: "Bu klasör çöp kutusunda.",
  klasor_disarida: "Klasör programın kendi klasörünün (KCDAI) içinde olmalı.",
  uygulama_klasoru_yok: "Programın kendi klasörü tanımlı değil.",
};
const KLASOR_SATIRI = (k) => `<form method="post" action="/aktarici/klasorler" style="margin:14px 0;text-align:left"><p style="margin:0 0 6px"><strong>${KACIS(k.rol)}</strong>: ${KLASOR_DURUMU[k.durum] ?? k.durum}${k.ad ? ` · ${KACIS(k.ad)}` : ""}</p><input type="hidden" name="rol" value="${KACIS(k.rol)}"><input name="klasor" aria-label="${KACIS(k.rol)} için Drive klasör bağlantısı" placeholder="Drive klasör bağlantısı" autocomplete="off" style="width:100%;box-sizing:border-box;font:inherit;padding:8px;margin-bottom:6px"><button class="dugme" type="submit" style="width:100%;border:0;font:inherit;font-weight:600;cursor:pointer">Bağla</button></form>`;

/** Public: what the program is and what it does with data. Google asks for this page before the sign-in can be opened to the team. */
const GIZLILIK_SAYFASI = `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KCD Hukuk · Gizlilik</title>
<body style="font:16px/1.55 system-ui;margin:0;background:#f6f5f2;color:#1c1c1a"><main style="max-width:40em;margin:0 auto;padding:2.5em 1.2em">
<h1 style="font-size:1.5em">KCD Hukuk · Gizlilik</h1>
<p>KCD Hukuk, KCD hukuk bürosunun kendi ekibi için kullandığı büro programıdır. Herkese açık bir hizmet değildir; yalnız büronun ekip listesindeki kişiler girebilir.</p>
<h2 style="font-size:1.1em">Girişte Google'dan ne istenir</h2>
<p>Ekip üyesi girerken yalnız kimliği (Google hesabının e-posta adresi) istenir. Bu adres, kişinin ekip listesinde olup olmadığını denetlemek için kullanılır. Üyenin kendi Drive'ına, e-postasına ya da takvimine erişim istenmez.</p>
<h2 style="font-size:1.1em">Büro verileri nerede durur</h2>
<p>Büro kayıtları programın Google Cloud veritabanında saklanır. Her yazmada kimin, ne zaman, hangi bölümü değiştirdiği de kaydedilir. Belgeler büronun Google Drive'ında, takvim kayıtları Google Takvim'inde durur; büro kayıtlarının tamamını (müvekkil bilgileri dahil) içeren yedek dosyaları büronun Drive'ındaki yedek klasörüne yazılır ve büro yöneticisi bunları kendi bilgisayarına indirebilir; yapay zekâ anahtarları yedeğe girmez. Program Drive'a ve Takvim'e büro yöneticisinin bir kez verdiği onayla erişir.</p>
<h2 style="font-size:1.1em">Kimlerle paylaşılır</h2>
<p>Veriler satılmaz ve reklam için kullanılmaz. Program Google Cloud üzerinde çalışır. Asistan kullanıldığında ilgili metin seçilen yapay zekâ sağlayıcısına gönderilir; metindeki adlar gizlenmez.</p>
<h2 style="font-size:1.1em">Erişimi kaldırma</h2>
<p>Büro yöneticisi, Google hesabının "Üçüncü taraf erişimi" sayfasından programın erişimini dilediği an kaldırabilir. Bir ekip üyesinin girişi, ekip listesinden çıkarılmasıyla sona erer.</p>
<h2 style="font-size:1.1em">İletişim</h2>
<p>Sorular için büro yöneticisine başvurun.</p>
<p style="margin-top:2em"><a href="/" style="color:#1c1c1a">Giriş sayfasına dön</a></p></main></body></html>`;

const GIRIS_SAYFASI = (ileti) =>
  `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KCD Hukuk</title>${GIRIS_BICIMI}
<body><main><img src="/simge-192.png" alt="" width="72" height="72"><h1>KCD Hukuk</h1>
<p class="not">${ileti}</p>
<a class="dugme" href="/aktarici/oturum/giris">Google ile giriş yap</a>
<p class="alt">KCD Hukuk Bürosu · büro programı · <a href="/gizlilik">Gizlilik</a></p></main></body></html>`;

function jsonOku(yol) {
  try {
    return JSON.parse(readFileSync(yol, "utf8"));
  } catch {
    return null;
  }
}

function jsonYaz(yol, deger) {
  mkdirSync(dirname(yol), { recursive: true });
  // private from the first byte (audit R-10): created with mode 0600, never readable by others for a moment
  writeFileSync(yol, JSON.stringify(deger, null, 1), { mode: 0o600 });
  chmodSync(yol, 0o600);
}

/**
 * Where the office approval is kept. On a developer's computer: a file. On Google Cloud Run the disk is wiped at every
 * restart, so it is a secret in Secret Manager, read and written with the service's own identity (no key file anywhere).
 */
/** The secret store could not be read or written: nothing was changed. */
/** The name Secret Manager gives a new version: projects/<project>/secrets/<secret>/versions/<number>. */
const ADLI_SURUM = /^projects\/[^/]+\/secrets\/[^/]+\/versions\/\d+$/;
const kasaHatasi = () => Object.assign(new Error("anahtar_kasasi"), { kod: "anahtar_kasasi" });

/** One secret in Google's Secret Manager, read and written with the service's own identity. The newest version is the value. */
function gizliKasa(gizliAd, getir) {
  let bellek; // undefined = not read yet
  const META = "http://metadata.google.internal/computeMetadata/v1";
  const meta = async (yol) => (await getir(`${META}/${yol}`, { headers: { "metadata-flavor": "Google" } })).text();
  const cagir = async (yol, init = {}) => {
    const t = JSON.parse(await meta("instance/service-accounts/default/token")).access_token;
    const proje = await meta("project/project-id");
    return getir(`https://secretmanager.googleapis.com/v1/projects/${proje}/secrets/${gizliAd}${yol}`, { ...init, headers: { authorization: `Bearer ${t}`, "content-type": "application/json" } });
  };
  return {
    async oku() {
      if (bellek !== undefined) return bellek;
      const y = await cagir("/versions/latest:access");
      if (y.status === 404) return (bellek = null);
      // unreachable now is not "empty": a caller that took it for empty would write over what is there (review finding 5)
      if (y.status !== 200) throw kasaHatasi();
      const g = await y.json();
      return (bellek = Buffer.from(g.payload?.data ?? "", "base64").toString("utf8") || null);
    },
    async yaz(deger) {
      const y = await cagir(":addVersion", { method: "POST", body: JSON.stringify({ payload: { data: Buffer.from(deger).toString("base64") } }) });
      if (y.status !== 200) throw kasaHatasi();
      const cevap = await y.json().catch(() => null);
      const yeni = typeof cevap?.name === "string" ? cevap.name : "";
      // only an answer that names the new version lets anything older be destroyed: an empty or odd name destroys NOTHING
      // (otherwise every version, the one just written included, would be taken for "older")
      if (!ADLI_SURUM.test(yeni)) {
        bellek = undefined; // what the vault now holds is not known: the next read asks it again
        console.error("anahtar kasası: yeni sürümün adı okunamadı, eski sürümlere dokunulmadı");
        throw kasaHatasi();
      }
      // an older version would still hold a key someone replaced or removed: destroy every version but the new one, all pages
      const yokEdilemeyen = [];
      let sayfa = "";
      for (let tur = 0; tur < 50; tur++) {
        const l = await cagir(`/versions?filter=state:ENABLED&pageSize=100${sayfa ? `&pageToken=${encodeURIComponent(sayfa)}` : ""}`);
        if (l.status !== 200) {
          yokEdilemeyen.push("liste");
          break;
        }
        const g = await l.json();
        for (const v of g.versions ?? []) {
          if (!v.name || v.name === yeni) continue;
          const d = await cagir(`/versions/${v.name.split("/").pop()}:destroy`, { method: "POST", body: "{}" });
          if (d.status !== 200) yokEdilemeyen.push(v.name);
        }
        sayfa = g.nextPageToken ?? "";
        if (!sayfa) break;
      }
      // a failed destroy is never ignored: it is logged (no key is in the line) and handed back to the caller
      if (yokEdilemeyen.length) console.error(`anahtar kasası: ${yokEdilemeyen.length} eski sürüm yok edilemedi (${yokEdilemeyen.join(", ")})`);
      bellek = deger;
      return { yokEdilemeyen };
    },
  };
}

export function ofisDeposu({ jetonYolu, gizliAd, getir }) {
  if (!gizliAd) {
    return {
      oku: async () => jsonOku(jetonYolu)?.yenileme ?? null,
      yaz: async (yenileme) => jsonYaz(jetonYolu, { yenileme, alindi: new Date().toISOString() }),
    };
  }
  const kasa = gizliKasa(gizliAd, getir);
  // an approval that cannot be read now is shown as "not connected"; the next request reads again
  return { oku: () => kasa.oku().catch(() => null), yaz: (yenileme) => kasa.yaz(yenileme) };
}

/**
 * Model keys, one per person and one for the office ("ofis"). A key goes in once and never comes out to a browser: the
 * screens get only its last four characters and the day it was saved. On a developer's computer: a file; hosted: a secret.
 */
export function anahtarDeposu({ yol, gizliAd, getir }) {
  const kasa = gizliAd ? gizliKasa(gizliAd, getir) : { oku: async () => (existsSync(yol) ? readFileSync(yol, "utf8") : null), yaz: async (d) => (mkdirSync(dirname(yol), { recursive: true }), writeFileSync(yol, d, { mode: 0o600 }), chmodSync(yol, 0o600)) };
  // every change reads the whole store, changes it and writes it back: one at a time, or two people saving at once lose a key (audit R-10)
  const sirali = kilitKur();
  const tek = (is) => sirali("anahtarlar", is);
  /** The whole store, or a refusal: only a store that was really read (or really does not exist) may be changed. */
  const kesinOku = async () => {
    let h;
    try {
      h = JSON.parse((await kasa.oku()) ?? "{}");
    } catch {
      throw kasaHatasi();
    }
    if (!h || typeof h !== "object" || Array.isArray(h)) throw kasaHatasi();
    return h;
  };
  /** For looking up a key to use: an unreadable store simply has none to give. */
  const hepsi = () => kesinOku().catch(() => ({}));
  /**
   * Every owner ("ofis" or a person's e-mail) holds a list of keys. A record written before lists existed is one
   * key; it is read as a list of one. Each key: { id, ad, saglayici, anahtar, model, taban?, tarih }.
   */
  const listesi = (h, kim) => {
    const k = h[kucuk(kim)];
    if (!k) return [];
    const ham = Array.isArray(k.anahtarlar) ? k.anahtarlar : k.anahtar ? [k] : [];
    return ham.filter((x) => x && typeof x.anahtar === "string").map((x, i) => ({ ...x, id: typeof x.id === "string" && x.id ? x.id : `k${i + 1}`, ad: typeof x.ad === "string" ? x.ad : "" }));
  };
  const yaz = async (h, kim, liste) => {
    if (liste.length) h[kucuk(kim)] = { anahtarlar: liste };
    else delete h[kucuk(kim)];
    await kasa.yaz(JSON.stringify(h));
  };
  const ozeti = (k) => ({ id: k.id, ad: k.ad, saglayici: k.saglayici ?? saglayiciTani(String(k.anahtar)) ?? "anthropic", model: k.model ?? "", son4: String(k.anahtar).slice(-4), tarih: k.tarih });
  return {
    /** Refuses when the store cannot be read, so a screen never says "no keys" about a store it could not see. */
    denetle: async () => void (await kesinOku()),
    /** One whole key, for the relay's own use only: the one with this id, else the owner's first. Never sent to a browser. */
    async al(kim, id) {
      const l = listesi(await hepsi(), kim);
      return (id ? l.find((x) => x.id === id) : l[0]) ?? null;
    },
    /** What a browser may know of the first key: never the key itself. */
    async ozet(kim) {
      const l = listesi(await hepsi(), kim);
      return l[0] ? ozeti(l[0]) : null;
    },
    async ozetler(kim) {
      return listesi(await hepsi(), kim).map(ozeti);
    },
    /** Adds a key beside the others. Refuses the same key twice and more than `ANAHTAR_AZAMI` for one owner. */
    ekle: (kim, kayit) => tek(async () => {
      const h = await kesinOku();
      const l = listesi(h, kim);
      if (l.some((x) => x.anahtar === kayit.anahtar)) return { kod: "anahtar_var" };
      if (l.length >= ANAHTAR_AZAMI) return { kod: "anahtar_cok" };
      const id = randomBytes(4).toString("hex");
      await yaz(h, kim, [...l, { ...kayit, id }]);
      return { id };
    }),
    /** Replaces everything the owner has with this one key (the single-key behaviour older callers rely on). */
    koy: (kim, kayit) => tek(async () => {
      const h = await kesinOku();
      await yaz(h, kim, [{ ...kayit, id: typeof kayit.id === "string" && kayit.id ? kayit.id : randomBytes(4).toString("hex") }]);
    }),
    modelSec: (kim, model, id) => tek(async () => {
      const h = await kesinOku();
      const l = listesi(h, kim);
      const hedef = id ? l.find((x) => x.id === id) : l[0];
      if (!hedef) return false;
      await yaz(h, kim, l.map((x) => (x === hedef ? { ...x, model } : x)));
      return true;
    }),
    /** Removes one key by id; without an id, every key of the owner. */
    sil: (kim, id) => tek(async () => {
      const h = await kesinOku();
      const l = listesi(h, kim);
      if (!l.length) return false;
      const kalan = id ? l.filter((x) => x.id !== id) : [];
      if (kalan.length === l.length) return false;
      await yaz(h, kim, kalan);
      return true;
    }),
  };
}

/** How many keys one owner may hold. */
export const ANAHTAR_AZAMI = 8;

/** The Claude models a key of Anthropic may use. The first is the default. */
export const MODELLER = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5", "claude-fable-5-2"];

/**
 * The providers a key may belong to (owner, 24.11.2026: "any key, not only Anthropic"). Anthropic is called through its
 * own SDK. Every other one here speaks the common chat-completions shape at its own address; `onek` lets the relay
 * recognise a key by how it begins. `diger` is any other service of that shape, at an address an owner types.
 */
export const SAGLAYICILAR = {
  anthropic: { ad: "Anthropic (Claude)", onek: ["sk-ant-"], model: MODELLER[0] },
  openai: { ad: "OpenAI", taban: "https://api.openai.com/v1", onek: ["sk-proj-", "sk-"] },
  nvidia: { ad: "NVIDIA", taban: "https://integrate.api.nvidia.com/v1", onek: ["nvapi-"] },
  google: { ad: "Google (Gemini)", taban: "https://generativelanguage.googleapis.com/v1beta/openai", onek: ["AIza"] },
  openrouter: { ad: "OpenRouter", taban: "https://openrouter.ai/api/v1", onek: ["sk-or-"] },
  groq: { ad: "Groq", taban: "https://api.groq.com/openai/v1", onek: ["gsk_"] },
  mistral: { ad: "Mistral", taban: "https://api.mistral.ai/v1", onek: [] },
  deepseek: { ad: "DeepSeek", taban: "https://api.deepseek.com/v1", onek: [] },
  diger: { ad: "Başka (adresini yazın)", onek: [] },
};

/** Which provider a key looks like, by its beginning: the longest matching prefix wins. Null when it cannot be told. */
export function saglayiciTani(anahtar) {
  let en = null;
  for (const [id, s] of Object.entries(SAGLAYICILAR)) for (const o of s.onek) if (anahtar.startsWith(o) && (!en || o.length > en.o.length)) en = { id, o };
  return en?.id ?? null;
}

/** An address an owner typed for "diger": https only, a real host name, never this machine or a private network. */
export function tabanGecerli(adres) {
  let u;
  try {
    u = new URL(adres);
  } catch {
    return false;
  }
  const h = u.hostname.toLowerCase();
  if (u.protocol !== "https:" || u.username || u.password) return false;
  if (!h.includes(".") || /^[\d.]+$/.test(h) || h.includes(":") || h.startsWith("[")) return false;
  return !/(^|\.)(localhost|internal|local|lan|home|corp)$/.test(h);
}

const tabani = (kayit) => (kayit.saglayici === "diger" ? kayit.taban : SAGLAYICILAR[kayit.saglayici]?.taban) ?? "";

/** One question to a service of the common chat-completions shape. Throws `{ kod }` like `modelCagir`. */
/** How long one answer may take before the lawyer is told the model did not answer (a few large models stay silent). */
export const MODEL_SURESI_MS = 180_000;

function bitisHatasi(neden, ret) {
  if (ret || neden === "content_filter" || neden === "refusal") return "model_reddetti";
  if (neden && !["stop", "end_turn", "stop_sequence"].includes(neden)) return "model_yarim";
  return null;
}

async function baglamSiniriniKontrolEt(yanit) {
  if (yanit.status !== 400 && yanit.status !== 413 && yanit.status !== 422) return;
  const sorun = await yanit.clone().json().catch(() => null);
  if (yanit.status === 413 || ["context_length_exceeded","prompt_too_long","input_too_long","request_too_large"].includes(sorun?.error?.code)) throw {kod:"istem_buyuk"};
}

export async function uyumluCagir({ taban, anahtar, model, istem, efor, profil = {}, getir = fetch, sure = MODEL_SURESI_MS }) {
  // effort exists only on some models of some providers: it is offered, and dropped when the service refuses it
  // unset means the highest this shape knows
  const eforu = efor === "low" || efor === "medium" ? efor : "high";
  const bitis = Date.now() + sure;
  const gonder = (ek) =>
    getir(`${taban.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${anahtar}`, "content-type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "user", content: istem }], [profil.tokenAlani ?? "max_tokens"]: profil.ciktiToken ?? 8000, ...ek }),
      // a redirect is never followed (audit R-12): the answer of a provider cannot send the key somewhere else
      redirect: "error",
      // every attempt shares one deadline: a retry never makes the lawyer wait longer than the limit
      signal: AbortSignal.timeout(Math.max(1, bitis - Date.now())),
    });
  const metni = (g) => (typeof g?.choices?.[0]?.message?.content === "string" && g.choices[0].message.content.trim() ? g.choices[0].message.content : null);
  let y, g = null, text = null;
  try {
    let ek = profil.eforDestegi === false ? {} : { reasoning_effort: eforu };
    y = await gonder(ek);
    await baglamSiniriniKontrolEt(y);
    if ((y.status === 400 || y.status === 422) && profil.eforDestegi !== false) y = await gonder((ek = {}));
    // one stumble of the provider is tried again with what the first try was sent with (the effort is kept)
    if (y.status >= 500) y = await gonder(ek);
    if (y.status === 200) {
      g = await y.json().catch(() => null);
      // an empty answer is reported as it is: there is no hidden second call (16-S-02)
      text = metni(g);
    }
  } catch (e) {
    const kod = e?.kod === "istem_buyuk" ? e.kod : e?.name === "TimeoutError" || e?.name === "AbortError" ? "zaman_asimi" : "ulasilamadi";
    console.log(`model: ${kod} · ${model}`);
    throw { kod };
  }
  const secim = g?.choices?.[0];
  const terminal = bitisHatasi(secim?.finish_reason, secim?.message?.refusal) ?? (text && !secim?.finish_reason ? "model_yarim" : null);
  if (terminal && (text || terminal === "model_reddetti")) throw { kod: terminal };
  const kod = y.status === 401 || y.status === 403 ? "anahtar_red" : y.status === 429 ? "limit" : y.status === 400 || y.status === 404 || y.status === 422 ? "model_yok" : y.status >= 500 ? "saglayici_hata" : y.status !== 200 ? "ulasilamadi" : text === null ? "bos_yanit" : null;
  if (kod) {
    // the reason is kept for whoever looks after the service; never the key, never the text
    console.log(`model: ${kod} · ${model} · durum ${y.status}${g?.choices?.[0]?.finish_reason ? ` · ${g.choices[0].finish_reason}` : ""}`);
    throw { kod };
  }
  return { text, model: typeof g.model === "string" ? g.model : model, kullanim: { girdi: g.usage?.prompt_tokens ?? 0, cikti: g.usage?.completion_tokens ?? 0 } };
}

/** How long a streamed answer may stay silent before it is given up, and how long it may run in all. */
export const AKIS_BOSLUK_MS = 60_000;
export const AKIS_TOPLAM_MS = 900_000;
/** How long a model may think without writing a single word of the answer. */
export const AKIS_ILK_METIN_MS = 240_000;

/**
 * The same question, answered piece by piece: `yaz(parca)` gets every piece of text as the provider sends it, so a
 * long draft is seen while it is written. The limit is silence (`bosluk`), not the length of the answer. `sinyal`
 * stops it from outside (the lawyer pressed Durdur or closed the page). Throws `{ kod }` like `uyumluCagir`.
 */
export async function uyumluAkis({ taban, anahtar, model, istem, efor, profil = {}, yaz, dusun, sinyal, getir = fetch, bosluk = AKIS_BOSLUK_MS, toplam = AKIS_TOPLAM_MS, ilkMetin = AKIS_ILK_METIN_MS }) {
  const eforu = efor === "low" || efor === "medium" ? efor : "high";
  const kes = new AbortController();
  let neden = "";
  const durdur = (n) => { if (!neden) neden = n; kes.abort(); };
  const disaridan = () => durdur("durduruldu");
  if (sinyal?.aborted) throw { kod: "durduruldu" };
  sinyal?.addEventListener("abort", disaridan, { once: true });
  const hepsi = setTimeout(() => durdur("zaman_asimi"), toplam);
  // the silence limit starts with the model's first sign of life; until then `ilkMetin` is the limit
  let sessiz = null;
  const canli = () => { clearTimeout(sessiz); sessiz = setTimeout(() => durdur("zaman_asimi"), bosluk); };
  // thinking keeps the line alive, but an answer that never starts is given up
  const ilk = setTimeout(() => durdur("zaman_asimi"), ilkMetin);
  const gonder = (ek) =>
    getir(`${taban.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${anahtar}`, "content-type": "application/json", accept: "text/event-stream" },
      body: JSON.stringify({ model, messages: [{ role: "user", content: istem }], [profil.tokenAlani ?? "max_tokens"]: profil.ciktiToken ?? 16000, stream: true, ...ek }),
      redirect: "error",
      signal: kes.signal,
    });
  let tamamlandi = false;
  let terminal = null;
  let text = "", gercekModel = model, kullanim = { girdi: 0, cikti: 0 }, durum = 0;
  try {
    let ek = profil.eforDestegi === false ? {} : { reasoning_effort: eforu };
    let y = await gonder(ek);
    await baglamSiniriniKontrolEt(y);
    if ((y.status === 400 || y.status === 422) && profil.eforDestegi !== false) y = await gonder((ek = {}));
    if (y.status >= 500) y = await gonder(ek);
    durum = y.status;
    if (y.status === 200 && y.body) {
      const coz = new TextDecoder();
      let artan = "";
      for await (const parca of y.body) {
        artan += coz.decode(parca, { stream: true });
        let i;
        while ((i = artan.indexOf("\n")) >= 0) {
          const satir = artan.slice(0, i).trim();
          artan = artan.slice(i + 1);
          if (!satir.startsWith("data:")) continue;
          const veri = satir.slice(5).trim();
          if (veri === "[DONE]") { tamamlandi = true; continue; }
          if (!veri) continue;
          let g = null;
          try { g = JSON.parse(veri); } catch { terminal = "model_yarim"; continue; }
          if (g?.error) terminal = "saglayici_hata";
          const secim = g?.choices?.[0];
          terminal ??= bitisHatasi(secim?.finish_reason, secim?.delta?.refusal);
          if (secim?.finish_reason === "stop") tamamlandi = true;
          if (typeof g?.model === "string") gercekModel = g.model;
          if (g?.usage) kullanim = { girdi: g.usage.prompt_tokens ?? 0, cikti: g.usage.completion_tokens ?? 0 };
          const delta = g?.choices?.[0]?.delta;
          const d = delta?.content;
          // only what the model itself sends counts as life: a provider's empty keep-alive lines do not
          if (typeof d === "string" && d) { canli(); clearTimeout(ilk); text += d; yaz?.(d); }
          else if (delta && (delta.reasoning_content || delta.reasoning)) { canli(); dusun?.(); }
        }
      }
    }
  } catch (e) {
    const kod = e?.kod === "istem_buyuk" ? e.kod : neden || "ulasilamadi";
    console.log(`model akış: ${kod} · ${model} · ${text.length} karakter`);
    throw { kod };
  } finally {
    clearTimeout(hepsi);
    clearTimeout(sessiz);
    clearTimeout(ilk);
    sinyal?.removeEventListener("abort", disaridan);
  }
  if (durum === 200 && (terminal || !tamamlandi)) throw { kod: terminal ?? "model_yarim" };
  const kod = durum === 401 || durum === 403 ? "anahtar_red" : durum === 429 ? "limit" : durum === 400 || durum === 404 || durum === 422 ? "model_yok" : durum >= 500 ? "saglayici_hata" : durum !== 200 ? "ulasilamadi" : !text.trim() ? "bos_yanit" : null;
  if (kod) {
    console.log(`model akış: ${kod} · ${model} · durum ${durum}`);
    throw { kod };
  }
  return { text, model: gercekModel, kullanim };
}

/** The model names a key may use, asked from the provider itself, so nobody has to guess a name. */
/** One provider may not stall the list of every key (16-S-04). */
export const MODEL_LISTESI_MS = 8_000;

export async function modelListesi(kayit, getir = fetch, sure = MODEL_LISTESI_MS) {
  if (kayit.saglayici === "anthropic") return MODELLER;
  try {
    const y = await getir(`${tabani(kayit).replace(/\/$/, "")}/models`, { headers: { authorization: `Bearer ${kayit.anahtar}` }, redirect: "error", signal: AbortSignal.timeout(sure) });
    if (y.status === 401 || y.status === 403) throw { kod: "anahtar_red" };
    if (y.status !== 200) return [];
    const g = await y.json();
    // only models that write text: search, speech, image and filter models cannot answer a lawyer
    const yazmaz = /embed|rerank|retriev|detector|guard|safety|pii|whisper|tts|speech|audio|asr|ocr|parse|clip|vision-encoder|video|image|diffusion|starcoder|codegen|translate|moderation|dall-e|sora/i;
    return (Array.isArray(g?.data) ? g.data : []).map((m) => m?.id).filter((x) => typeof x === "string" && !yazmaz.test(x)).sort().slice(0, 400);
  } catch (e) {
    if (e?.kod) throw e;
    return [];
  }
}

/**
 * One question to the model with one person's (or the office's) key, through the official SDK. Streams so a long
 * answer cannot hit an HTTP timeout, and lets the API fall back to another model when a safety classifier declines.
 * Throws `{ kod }` with one of: anahtar_red, limit, model_reddetti, ulasilamadi.
 */
export const EFORLAR = ["low", "medium", "high", "xhigh", "max"];

/** The provider failed before it answered: the person's per-minute and per-day counts are given back (16-S-03). */
const SAGLAYICI_YANITSIZ = new Set(["anahtar_red", "limit", "saglayici_hata", "ulasilamadi"]);

/** Never "max" by itself (16-S-02): the job decides the default in `kota.eforSinirla`; this is only the last fallback. */
export const VARSAYILAN_EFOR = "high";

export async function modelCagir({ anahtar, model, istem, profil = {}, efor = VARSAYILAN_EFOR, yaz, dusun, sinyal }) {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const istemci = new Anthropic({ apiKey: anahtar });
  let ileti;
  try {
    const akis = istemci.beta.messages.stream(
      {
        model,
        max_tokens: profil.ciktiToken ?? 32000,
        output_config: { effort: EFORLAR.includes(efor) ? efor : VARSAYILAN_EFOR },

        messages: [{ role: "user", content: istem }],
      },
      sinyal ? { signal: sinyal } : undefined,
    );
    if (yaz) akis.on("text", (parca) => yaz(parca));
    if (dusun) akis.on("thinking", () => dusun());
    ileti = await akis.finalMessage();
  } catch (e) {
    if (sinyal?.aborted) throw { kod: "durduruldu" };
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw { kod: "anahtar_red" };
    if (e instanceof Anthropic.RateLimitError) throw { kod: "limit" };
    if (e instanceof Anthropic.APIError && e.status === 529) throw { kod: "limit" };
    throw { kod: "ulasilamadi" };
  }
  const bitis = bitisHatasi(ileti.stop_reason) ?? (!ileti.stop_reason ? "model_yarim" : null);
  if (bitis) throw { kod: bitis };
  const text = ileti.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  if (!text.trim()) throw { kod: "bos_yanit" };
  return { text, model: ileti.model, kullanim: { girdi: ileti.usage?.input_tokens ?? 0, cikti: ileti.usage?.output_tokens ?? 0 } };
}

/** One JSON line to the service log for what a person does that costs or changes something. Never a key, a code, a body or a text. */
export function olay(tur, kisi, ayrinti = {}) {
  console.log(JSON.stringify({ olay: tur, kisi: kisi ?? null, ...ayrinti }));
}

/** The public address of a hosted relay must be https (the session cookie is `Secure` only then); a local development address may be http. */
export function adresDenetle(adres) {
  if (!adres) return { ok: true };
  try {
    const u = new URL(adres);
    if (u.protocol === "https:") return { ok: true };
    if (u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1")) return { ok: true };
  } catch {
    /* refused below */
  }
  return { ok: false };
}

export function aktariciKur({ veri = VERI, sayfa = SAYFA, port = PORT, getir = fetch, adres = process.env.KCD_ADRES, gizliAd = process.env.KCD_OFIS_GIZLISI, anahtarGizlisi = process.env.KCD_ANAHTAR_GIZLISI, model = modelCagir, simdi = () => Date.now(), cozucu = (ad) => dnsAra(ad, { all: true }) } = {}) {
  const kota = kotaKur({ simdi });
  /** One question with one stored key: Anthropic through its SDK, every other provider through the common shape. */
  /** A record saved before providers existed has no provider: it is told from the key itself. */
  const tam = (kayit) => (kayit.saglayici ? kayit : { ...kayit, saglayici: saglayiciTani(kayit.anahtar) ?? "anthropic" });
  /** The person's own choice of model and effort comes with each question; the record's model is only the fallback. */
  const sorKayitla = (ham, istem, istenenModel, efor, akis = null) => {
    const kayit = tam(ham);
    const secilen = typeof istenenModel === "string" && istenenModel.trim() ? istenenModel.trim().slice(0, 200) : kayit.model;
    if (kayit.saglayici === "anthropic" && secilen && !MODELLER.includes(secilen)) throw { kod: "model_yok" };
    const profil = modelProfili(kayit.saglayici,secilen || MODELLER[0],istem);
    if (kayit.saglayici === "anthropic") return model({ ...(profil.ciktiToken ? {profil} : {}), anahtar: kayit.anahtar, model: MODELLER.includes(secilen) ? secilen : MODELLER[0], istem, efor: EFORLAR.includes(efor) ? efor : VARSAYILAN_EFOR, ...(akis ?? {}) });
    if (!secilen) return Promise.reject({ kod: "model_sec" });
    return (async () => {
      // audit R-12: an address an owner typed is checked again before EVERY call (a name can be moved into the private network later)
      if (kayit.saglayici === "diger" && !(await tabanDogrula(tabani(kayit), cozucu)).ok) throw { kod: "ulasilamadi" };
      return akis ? uyumluAkis({ profil, taban: tabani(kayit), anahtar: kayit.anahtar, model: secilen, istem, efor, getir, ...akis }) : uyumluCagir({ profil, taban: tabani(kayit), anahtar: kayit.anahtar, model: secilen, istem, efor, getir });
    })();
  };
  /** The model names of a key; an address that no longer resolves to a public one lists nothing. */
  const modelListesiGuvenli = async (t) => (t.saglayici === "diger" && !(await tabanDogrula(tabani(t), cozucu)).ok ? [] : modelListesi(t, getir));
  const ayarYolu = join(veri, "ayar.json");
  const jetonYolu = join(veri, "jeton.json");
  const kendi = (adres || `http://localhost:${port}`).replace(/\/$/, "");
  const ofis = ofisDeposu({ jetonYolu, gizliAd, getir });
  /** The gazette pages already fetched, by the day that was asked for. */
  const gazeteler = new Map();
  const gazeteYok = new Map();
  const anahtarlar = anahtarDeposu({ yol: join(veri, "anahtarlar.json"), gizliAd: anahtarGizlisi, getir });
  // the office database (docs/VERITABANI.md): only the trial environment may be written until the configuration opens the real one
  const uyku = ictihatUyku({ getir });
  // official rates: the key of the free TCMB data service is the office's, set by a yönetici; the relay only
  // fetches and keeps PROPOSALS (memory and veri/oran.json), a person approves them on the page and the page writes the table
  const ORAN_ANAHTARI = "tcmb-evds";

  const oranYolu = join(veri, "oran.json");
  const db = veritabaniKapisi({ getir });
  const oranOrtam = process.env.KCD_DB_ORTAM;
  const kaliciOran = ORTAMLAR.includes(oranOrtam) && (oranOrtam !== "canli" || process.env.KCD_DB_CANLI === "1") ? oranDeposu(db, oranOrtam) : null;
  let oranZamani = null, oranOkundu = 0, oranOkuma = null;
  const oranKayit = jsonOku(oranYolu) ?? {};
  const yayinlar = yayinKurallari(process.env.KCD_RESMI_YAYINLAR);
  const oran = { eksikKaynaklar: oranKayit.eksikKaynaklar ?? [], yayinlar: oranKayit.yayinlar ?? {}, asgariHata: oranKayit.asgariHata ?? null, sonKontrol: oranKayit.surum === 3 ? oranKayit.sonKontrol : null, hata: oranKayit.hata ?? null, oneriler: oranKayit.surum === 3 && Array.isArray(oranKayit.oneriler) ? oranKayit.oneriler : [], calisiyor: null };
  const oranYukle = async () => {
    if (!kaliciOran || (oranOkundu && Date.now() - oranOkundu < 60000)) return;
    oranOkuma ??= (async () => {
      const k = await kaliciOran.oku();
      oranZamani = k.zaman;
      const veri = k.veri ?? {};
      Object.assign(oran, { eksikKaynaklar: veri.eksikKaynaklar ?? [], yayinlar: veri.yayinlar ?? {}, asgariHata: veri.asgariHata ?? null,
        sonKontrol: veri.surum === 3 ? veri.sonKontrol : null, hata: veri.hata ?? null, oneriler: veri.surum === 3 ? (veri.oneriler ?? []) : [] });
      oranOkundu = Date.now();
    })().finally(() => { oranOkuma = null; });
    await oranOkuma;
  };
  const oranKaydet = async () => {
    const veri = { surum: 3, eksikKaynaklar: oran.eksikKaynaklar, yayinlar: oran.yayinlar, asgariHata: oran.asgariHata, sonKontrol: oran.sonKontrol, hata: oran.hata, oneriler: oran.oneriler };
    if (kaliciOran) {
      try { oranZamani = await kaliciOran.yaz(veri, oranZamani); oranOkundu = Date.now(); }
      catch (e) { oranOkundu = 0; throw e; }
    } else jsonYaz(oranYolu, veri);
  };
  /** Keep one unfiltered source snapshot across simultaneous checks. Filter only the requesting client’s reply. */
  const oranKontrol = () => {
    oran.calisiyor ??= (async () => {
      try {
        await oranYukle();
        const k = await anahtarlar.al(ORAN_ANAHTARI);
        const [sayfa, evds, ucret] = await Promise.all([
          sayfalariGetir({ getir }),
          k ? oranlariGetir({ anahtar: k.anahtar, getir }) : { oranlar: [] },
          asgariGetir(getir),
        ]);
        // Published percentages take precedence over values derived from an index.
        const oranlar = new Map();
        for (const item of [...evds.oranlar, ...sayfa.oranlar]) oranlar.set(item.tablo + "|" + item.a, item);
        oran.eksikKaynaklar = [...SAYFADAN_OKUNAN.filter(id=>!sayfa.oranlar.some(o=>o.tablo===id)),
          ...(k ? endeksSerileri().filter(s=>!evds.oranlar.some(o=>o.tablo===s.tablo)).map(s=>s.tablo) : [])];
        oran.asgariHata = ucret ? null : "ÇSGB dönem ve tutarı doğrulanamadı.";
        const bugunYili = Number(new Intl.DateTimeFormat("en", { year:"numeric", timeZone:"Europe/Istanbul" }).format(new Date()));
        const [izlenen, gazeteler, dayanaklar] = await Promise.all([

          yayinlariKontrol(yayinlar, oran.yayinlar, getir),
          hesapGazeteleri(oran.yayinlar, getir),
          hesapDayanaklariniKontrol(oran.yayinlar, getir, bugunYili),
        ]);
        oran.yayinlar = { ...izlenen, ...gazeteler, ...dayanaklar };
        oran.sonKontrol = new Date().toISOString();
        oran.hata = oranlar.size ? null : (evds.hata ?? sayfa.hata ?? "ulasilamadi");
        oran.oneriler = [...oranlar.values(), ...(ucret ?? []), ...Object.values(dayanaklar).filter(d => /^gib-tarife-\d{4}$/.test(d.tablo) && Number(d.tablo.slice(-4)) >= bugunYili).flatMap(gibTarifeOnerileri)];
        await oranKaydet();
      } catch {
        oran.hata = "ulasilamadi";
      } finally {
        oran.calisiyor = null;
      }
    })();
    return oran.calisiyor;
  };
  // the office's tables kept in the database as they are (docs/VERITABANI.md §8.6): same door, same ceiling; the copy-in
  // reads Google with the office access this relay already holds (`erisimAl`), and the allow-list of workbooks applies
  const tabloDepo = tabloDeposu({ kapi: db, tablolar: () => ayar().tablolar, canliAcik: () => ayar().dbCanli === true, saat: () => new Date(simdi()) });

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
  const driveIste = async (adres, init = {}) => {
    // SAFETY RULE (owner, 24.11.2026): the program can never delete a file. No request that deletes or trashes anything
    // in Drive leaves this relay, whoever asks and for whatever reason.
    if (silmeIstegiMi(adres, init)) throw { kod: "silme_yasak" };
    // audit R-04: only the shapes the program really uses leave (no move, share, overwrite, trash by any spelling)
    const izin = driveIstegiDenetle(adres, init);
    if (!izin.ok) throw { kod: izin.kod };
    const t = await erisimAl();
    if (!t) throw { kod: "giris_yok" };
    // a hung Google connection must not hold a request for ever (audit R-15)
    return getir(adres, { signal: AbortSignal.timeout(30_000), ...init, headers: { authorization: `Bearer ${t}`, ...(init.headers ?? {}) } });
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
  const yedekler = yedekHizmeti({ depo: tabloDepo, drive: yedekDrive({ iste: driveIste }), klasor: async () => (await yedekKlasorleri())[0] ?? null, baglanti: () => ayar().baglanti, izinli: (ortam) => tabloDepo.izinliListe(ortam, ayar().tablolar), surum: process.env.K_REVISION ?? "yerel", saat: () => new Date(simdi()) });
  /** While maintenance is on nothing is written for the office, Drive and Calendar included. An unreachable database does not block. */
  /** "acik", "kapali" or "bilinmiyor": a state that cannot be read is NOT "off" (a write must not slip through a restore). */
  const bakimDurumu = async () => {
    try {
      return (await tabloDepo.bakimOku(ayar().dbOrtam ?? OFIS_ORTAMI)).acik === true ? "acik" : "kapali";
    } catch {
      return "bilinmiyor";
    }
  };
  /** The refusal a protected Drive or Calendar write gets while maintenance is on, or while it cannot be known; null when the write may go on. */
  const bakimRedi = async (res) => {
    const d = await bakimDurumu();
    if (d === "acik") return yanit(res, 423, { kod: "bakimda" });
    if (d === "bilinmiyor") return yanit(res, 503, { kod: "bakim_okunamadi" });
    return null;
  };
  async function yedekIstegi(res, { alt, yontem, kisi, govde }) {
    if (yontem !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
    if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
    const g = govde && typeof govde === "object" && !Array.isArray(govde) ? govde : {};
    // the environment the relay is set to is the one that counts; the page's own word only where none is set
    const ortam = ayar().dbOrtam ?? g.ortam ?? OFIS_ORTAMI;
    const dosyaId = typeof g.dosyaId === "string" ? g.dosyaId : "";
    // audit R-16: a folder the page names must be one the office bound for backups and allowed to be written
    if (g.klasor !== undefined && !(await yedekKlasorleri()).includes(g.klasor)) return yanit(res, 403, { kod: "izin_yok" });
    if (alt === "yedek-indir") {
      const s = await yedekler.indir(ortam, kisi, dosyaId);
      if (!s.ok) return yanit(res, yanitDurumu(s.kod), { kod: s.kod });
      res.writeHead(200, { "content-type": "application/zip", "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(s.ad)}`, "content-length": String(s.icerik.length), "cache-control": "no-store" });
      return void res.end(s.icerik);
    }
    const s = await (alt === "yedek" ? yedekler.al(ortam, { kim: kisi, otomatik: g.otomatik === true })
      : alt === "yedek-durum" ? yedekler.durum(ortam)
      : alt === "yedek-liste" ? yedekler.liste(ortam)
      : alt === "geri-yukle" ? yedekler.geriYukle(ortam, kisi, dosyaId, g.onay, { onceYedeksiz: g.onceYedeksiz === true })
      : yedekler.bakim(ortam, kisi, g.acik));
    if (alt === "geri-yukle" || alt === "bakim") olay(alt === "bakim" ? "bakim" : "geri_yukleme", kisi, { sonuc: s.ok ? "tamam" : s.kod });
    const { ok, ...gerisi } = s;
    return yanit(res, ok ? 200 : yanitDurumu(s.kod), gerisi);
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
  async function okumaOnbellegi() {
    if (onbellekId) return onbellekId;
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

  async function gdocMetni(gid) {
    const y = await driveIste(`${DRIVE}/${encodeURIComponent(gid)}/export?mimeType=${encodeURIComponent("text/plain")}`);
    return y.status === 200 ? await y.text() : "";
  }

  /**
   * The text of a file sent from the lawyer's computer (not yet in Drive): a UYAP .udf and plain text are read here; a PDF, a
   * Word file or a scan is converted by Drive once and the converted copy is KEPT in the reading cache under the file's own
   * fingerprint (nothing is ever deleted; the same file is read at once the next time).
   */
  async function yuklemedenMetin(bayt, ad, mime) {
    if (bayt.length > DOSYA_SINIRI) throw { kod: "buyuk" };
    let metin = "";
    if (/\.udf$/i.test(ad)) metin = udfMetni(bayt);
    else if (/^text\//.test(mime) || /\.txt$/i.test(ad)) metin = bayt.toString("utf8");
    else {
      const onbellek = await okumaOnbellegi();
      const adi = `okuma yukleme ${createHash("sha256").update(bayt).digest("hex")}`;
      const q = `'${onbellek}' in parents and name = '${tirnak(adi)}' and trashed = false`;
      const v = await driveIste(`${DRIVE}?q=${encodeURIComponent(q)}&fields=${encodeURIComponent("files(id)")}&pageSize=1&supportsAllDrives=true&includeItemsFromAllDrives=true`);
      let kopya = v.status === 200 ? (((await v.json()).files ?? [])[0]?.id ?? null) : null;
      if (!kopya) {
        const sinir = `kcd${randomBytes(12).toString("hex")}`;
        const govde = Buffer.concat([
          Buffer.from(`--${sinir}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: adi, mimeType: GDOC, parents: [onbellek] })}\r\n--${sinir}\r\nContent-Type: ${/^[\w.+-]+\/[\w.+-]+$/.test(mime) ? mime : "application/octet-stream"}\r\n\r\n`, "utf8"),
          bayt,
          Buffer.from(`\r\n--${sinir}--`, "utf8"),
        ]);
        const y = await driveIste("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&ocrLanguage=tr&fields=id&supportsAllDrives=true", { method: "POST", headers: { "content-type": `multipart/related; boundary=${sinir}` }, body: govde });
        kopya = y.status === 200 ? (await y.json()).id : null;
      }
      if (kopya) metin = await gdocMetni(kopya);
    }
    metin = metin.replace(/^﻿/, "").replace(/\u0000/g, "").trim();
    if (!metin) throw { kod: "okunamadi" };
    return metin;
  }

  /** The text of one file. PDFs, Word files and scans are read from a converted copy kept in the reading cache. */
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
    } else {
      // Drive reads a PDF, a Word file or a scan by converting a copy. That copy is KEPT in the office's own reading
      // cache (nothing is ever deleted): the same file is then read at once the next time.
      const onbellek = await okumaOnbellegi();
      const adi = `okuma ${id} ${b.degisti || "0"}`;
      const q = `'${onbellek}' in parents and name = '${tirnak(adi)}' and trashed = false`;
      const v = await driveIste(`${DRIVE}?q=${encodeURIComponent(q)}&fields=${encodeURIComponent("files(id)")}&pageSize=1&supportsAllDrives=true&includeItemsFromAllDrives=true`);
      let kopya = v.status === 200 ? (((await v.json()).files ?? [])[0]?.id ?? null) : null;
      if (!kopya) {
        const k = await driveIste(`${DRIVE}/${encodeURIComponent(id)}/copy?ocrLanguage=tr&fields=id&supportsAllDrives=true`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: adi, mimeType: GDOC, parents: [onbellek] }) });
        kopya = k.status === 200 ? (await k.json()).id : null;
      }
      if (kopya) metin = await disa(kopya);
    }
    metin = metin.replace(/^\uFEFF/, "").trim();
    if (!metin) throw { kod: "okunamadi" };
    return { id, ad: b.ad, metin: metin.slice(0, METIN_SINIRI), kisaltildi: metin.length > METIN_SINIRI };
  }
  const kullanim = new Map(); // "gün|e-posta" → { cagri, girdi, cikti }: counts only, never a word of the text
  const yonlendirme = `${kendi}${KOK}/geri`;
  const durumlar = new Map(); // state nonce → { tur: "ofis" | "kisi", bitis } (audit R-06: expires, capped)
  // audit R-07: sessions can be ended on the server. `iptalAni`: person → sessions issued before this moment are dead;
  // `kapaliOturumlar`: ended sessions by their own id. Kept in memory and in veri/oturum-iptal.json (a host that wipes its disk at a
  // restart loses the list, but a cookie never lives longer than 12 hours and a removed team member is cut by the EKİP check at once).
  const iptalYolu = join(veri, "oturum-iptal.json");
  const iptalKayit = jsonOku(iptalYolu) ?? {};
  const iptalAni = new Map(Object.entries(iptalKayit.iptal ?? {}).filter(([, v]) => typeof v === "number"));
  const kapaliOturumlar = new Map(Object.entries(iptalKayit.kapali ?? {}).filter(([, v]) => typeof v === "number"));
  // 16-S-06: the same lists are also kept in the office database (one small record beside the tables), so a restart on a host
  // whose disk is wiped, or another running copy, still refuses every ended session. The database is merged in, never trusted
  // alone: if it cannot be reached the memory and the disk copy keep working and nobody is signed out because of it.
  const OTURUM_DURUMU = "oturumiptal";
  const iptalDbOrtami = () => ayar().dbOrtam ?? OFIS_ORTAMI;
  let iptalYuklendi = 0;
  let iptalYukleniyor = null;
  let iptalYazim = Promise.resolve();
  const iptalBirlestir = (veriDb) => {
    const t = simdi();
    for (const [k, v] of Object.entries(veriDb?.iptal ?? {})) if (typeof v === "number" && v > (iptalAni.get(k) ?? 0)) iptalAni.set(k, v);
    for (const [k, v] of Object.entries(veriDb?.kapali ?? {})) if (typeof v === "number" && v > t && v > (kapaliOturumlar.get(k) ?? 0)) kapaliOturumlar.set(k, v);
  };
  /** Reads the record at most every 30 seconds (and at once on the first signed-in request); an unreachable database is tried again in 10. */
  const iptalYukle = async () => {
    if (iptalYuklendi && simdi() - iptalYuklendi < 30_000) return;
    iptalYukleniyor ??= (async () => {
      let tamam = false;
      try {
        const r = await tabloDepo.durumOku(iptalDbOrtami(), OTURUM_DURUMU);
        if (r.ok) { iptalBirlestir(r.veri); tamam = true; }
      } catch { /* the memory and the disk copy keep working */ }
      iptalYuklendi = tamam ? simdi() : simdi() - 20_000;
    })().finally(() => { iptalYukleniyor = null; });
    await iptalYukleniyor;
  };
  /** Merges what other copies wrote, then writes the lists; the write is refused and read again if somebody wrote in between. */
  const iptalDbYaz = async () => {
    if (!ayar().baglanti) return false;
    for (let deneme = 0; deneme < 3; deneme++) {
      const r = await tabloDepo.durumOku(iptalDbOrtami(), OTURUM_DURUMU);
      if (!r.ok) return false;
      iptalBirlestir(r.veri);
      const t = simdi();
      for (const [k, b] of kapaliOturumlar) if (b < t) kapaliOturumlar.delete(k);
      while (kapaliOturumlar.size > 5000) kapaliOturumlar.delete(kapaliOturumlar.keys().next().value);
      const y = await tabloDepo.durumYaz(iptalDbOrtami(), OTURUM_DURUMU, { iptal: Object.fromEntries(iptalAni), kapali: Object.fromEntries(kapaliOturumlar) }, r.zaman);
      if (y.ok) return true;
      if (y.kod !== "cakisma") return false;
    }
    return false;
  };
  const iptalKaydet = async () => {
    const t = simdi();
    for (const [k, b] of kapaliOturumlar) if (b < t) kapaliOturumlar.delete(k);
    while (kapaliOturumlar.size > 5000) kapaliOturumlar.delete(kapaliOturumlar.keys().next().value);
    try {
      jsonYaz(iptalYolu, { iptal: Object.fromEntries(iptalAni), kapali: Object.fromEntries(kapaliOturumlar) });
    } catch {
      /* a read-only disk: the list lives as long as this process */
    }
    // the sign-out is answered only after it is in the database (writes are one at a time); a database that cannot be reached is not an error here
    iptalYazim = iptalYazim.then(iptalDbYaz).catch(() => false);
    await iptalYazim;
  };
  /** Every session of this person issued before now is over. */
  const oturumlariIptalEt = async (eposta) => {
    iptalAni.set(kucuk(eposta), simdi());
    await iptalKaydet();
  };
  const oturumGecerliMi = (o) => {
    if (o.s && kapaliOturumlar.has(o.s)) return false;
    const sinir = Math.max(iptalAni.get(kucuk(o.e)) ?? 0, Number(process.env.KCD_OTURUM_ONCESI) || 0);
    // a session issued at or before the moment of the ban is over; one issued after it is new
    return sinir === 0 || (typeof o.i === "number" && o.i > sinir);
  };
  let erisim = null; // { deger, bitis }
  let ekip = null; // { epostalar, bitis }

  /** Settings come from the environment on a host and from veri/ayar.json on a developer's computer; the cookie secret is made once. */
  const ayar = () => {
    const a = jsonOku(ayarYolu) ?? {};
    const e = process.env;
    if (e.KCD_ISTEMCI_ID) a.istemciId = e.KCD_ISTEMCI_ID;
    if (e.KCD_ISTEMCI_SIRRI) a.istemciSirri = e.KCD_ISTEMCI_SIRRI;
    if (e.KCD_BAGLANTI) a.baglanti = e.KCD_BAGLANTI;
    if (e.KCD_TABLOLAR) a.tablolar = e.KCD_TABLOLAR.split(",").map((x) => x.trim()).filter(Boolean);
    if (e.KCD_YONETICILER) a.yoneticiler = e.KCD_YONETICILER.split(",").map((x) => x.trim()).filter(Boolean);
    if (e.KCD_OTURUM_SIRRI) a.oturumSirri = e.KCD_OTURUM_SIRRI;
    if (e.KCD_OFIS_HESABI) a.ofisHesabi = e.KCD_OFIS_HESABI;
    if (e.KCD_DB_ORTAM) a.dbOrtam = e.KCD_DB_ORTAM;
    if (e.KCD_DB_CANLI === "1") a.dbCanli = true; // the real environment opens only by this variable (the data folder of a Cloud Run instance does not persist)
    if (e.KCD_YEDEK_KLASORU) a.yedekKlasoru = e.KCD_YEDEK_KLASORU;
    if (!a.oturumSirri) {
      a.oturumSirri = randomBytes(32).toString("base64url");
      try {
        jsonYaz(ayarYolu, { ...(jsonOku(ayarYolu) ?? {}), oturumSirri: a.oturumSirri });
      } catch {
        /* a read-only disk: the secret lives as long as this process; a host sets KCD_OTURUM_SIRRI */
      }
    }
    return a;
  };
  const yoneticiMi = (eposta) => (ayar().yoneticiler ?? []).map(kucuk).includes(kucuk(eposta));

  /** Who may sign in: the owner(s) named in the settings, and every active EKİP row of the connection file (read at most once a minute). */
  async function izinliMi(eposta) {
    if (yoneticiMi(eposta)) return true;
    const liste = await ekipOku();
    return liste ? liste.includes(kucuk(eposta)) : false;
  }

  /** A signed-in person who is no longer on the team: true only when the list was read and the address is not on it (a passing
   * Google error never signs anyone out). Checked on every request, so a removed member loses access within a minute. */
  async function ekiptenCikmis(eposta) {
    if (yoneticiMi(eposta) || !ayar().baglanti) return false;
    const liste = await ekipOku();
    // an empty list means the sheet could not be understood (renamed tab, missing heading): nobody is signed out on that
    return liste && liste.length > 0 ? !liste.includes(kucuk(eposta)) : false;
  }

  /** The team's addresses, read at most once a minute; null when they could not be read. */
  async function ekipOku() {
    const a = ayar();
    if (!a.baglanti) return null;
    if (!ekip || ekip.bitis < simdi()) {
      const epostalar = await ekipListesi({ ortam: a.dbOrtam ?? OFIS_ORTAMI, baglanti: a.baglanti, depo: tabloDepo });
      if (!epostalar) return null;
      ekip = { epostalar, bitis: simdi() + 60_000 };
    }
    return ekip.epostalar;
  }

  async function jetonIste(govde) {
    const a = ayar();
    const y = await getir("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: a.istemciId ?? "", client_secret: a.istemciSirri ?? "", ...govde }).toString(),
    });
    const g = await y.json().catch(() => ({}));
    return y.status === 200 && g.access_token ? g : null;
  }

  async function erisimAl() {
    if (erisim && erisim.bitis - 60_000 > Date.now()) return erisim.deger;
    const yenileme = await ofis.oku();
    if (!yenileme) return null;
    const g = await jetonIste({ grant_type: "refresh_token", refresh_token: yenileme });
    if (!g) return null;
    erisim = { deger: g.access_token, bitis: Date.now() + (g.expires_in ?? 3600) * 1000 };
    return erisim.deger;
  }

  function yanit(res, kod, govde, basliklar = {}) {
    const b = typeof govde === "string" ? (govde.startsWith("<!doctype") ? kurulumEkle(govde) : govde) : JSON.stringify(govde);
    res.writeHead(kod, { "content-type": typeof govde === "string" ? "text/html; charset=utf-8" : "application/json; charset=utf-8", "cache-control": "no-store", ...basliklar });
    res.end(b);
  }

  async function govdeOku(req) {
    const parca = [];
    let boyut = 0;
    for await (const c of req) {
      boyut += c.length;
      if (boyut > 30_000_000) throw new Error("buyuk");
      parca.push(c);
    }
    return Buffer.concat(parca);
  }

  async function isle(req, res) {
    const u = new URL(req.url ?? "/", kendi);
    const yol = u.pathname;
    if (!kaynakUygun(req.method ?? "GET", req.headers.origin, kendi)) return yanit(res, 403, { kod: "kaynak_red" });
    const a = ayar();
    const simdiMs = simdi();
    const oturum = oturumAyrinti(a.oturumSirri, cerezOku(req.headers.cookie, "kcd_o"), simdiMs);
    // only a relay that is connected to the office database keeps the ended sessions there (`baglanti` is set on every real host)
    if (oturum && a.baglanti) await iptalYukle();
    let kisi = oturum && oturumGecerliMi(oturum) ? oturum.e : null;
    const cerez = (deger, omur) => `kcd_o=${deger}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${omur}${kendi.startsWith("https:") ? "; Secure" : ""}`;
    const durumCerezi = (deger, omur) => `kcd_s=${deger}; Path=${KOK}; HttpOnly; SameSite=Lax; Max-Age=${omur}${kendi.startsWith("https:") ? "; Secure" : ""}`;
    // removed from the team since signing in: the session ends now, not when the cookie expires, and every cookie the person
    // held stays dead even if they are added again later (audit R-07)
    if (kisi && (await ekiptenCikmis(kisi))) {
      await oturumlariIptalEt(kisi);
      kisi = null;
      res.setHeader("set-cookie", cerez("", 0));
    }
    // the idle part slides with use (at most every 5 minutes); the absolute end never moves
    if (kisi && oturum.g !== undefined && (yol === "/" || yol.startsWith(`${KOK}/`)) && oturum.g - simdiMs < OTURUM_BOSTA_MS - OTURUM_YENILEME_ARASI_MS) {
      const g = Math.min(oturum.b, simdiMs + OTURUM_BOSTA_MS);
      res.setHeader("set-cookie", cerez(oturumImzala(a.oturumSirri, oturum.e, oturum.b, { i: oturum.i, g, s: oturum.s }), Math.max(1, Math.floor((oturum.b - simdiMs) / 1000))));
    }
    const googleaGit = (tur, kapsam, ek) => {
      // the state is signed, lives ten minutes and is tied to this browser by a cookie, so a callback opened in another browser fails
      const nonce = randomBytes(16).toString("hex");
      const bitis = simdiMs + DURUM_OMRU_MS;
      for (const [k, v] of durumlar) if (v.bitis <= simdiMs) durumlar.delete(k);
      while (durumlar.size >= DURUM_AZAMI) durumlar.delete(durumlar.keys().next().value);
      durumlar.set(nonce, { tur, bitis });
      const govde = b64(JSON.stringify({ r: nonce, t: tur, b: bitis }));
      const durum = `${govde}.${createHmac("sha256", a.oturumSirri).update(govde).digest("base64url")}`;
      const p = new URLSearchParams({ client_id: a.istemciId, redirect_uri: yonlendirme, response_type: "code", scope: kapsam, state: durum, ...ek });
      res.writeHead(302, { location: `https://accounts.google.com/o/oauth2/v2/auth?${p}`, "set-cookie": durumCerezi(nonce, DURUM_OMRU_MS / 1000) });
      res.end();
    };

    if (yol === "/gizlilik") return yanit(res, 200, GIZLILIK_SAYFASI);
    // public: the install manifest and the icons (no office data in them)
    if (yol === "/kurulum.webmanifest") {
      res.writeHead(200, { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "public, max-age=3600" });
      return res.end(JSON.stringify(KURULUM_BILDIRIMI));
    }
    const simge = /^\/(simge-(?:180|192|512)\.png)$/.exec(yol)?.[1];
    if (simge) {
      const dosya = join(SIMGE, simge);
      if (!existsSync(dosya)) return yanit(res, 404, { kod: "adres_yok" });
      res.writeHead(200, { "content-type": "image/png", "cache-control": "public, max-age=86400" });
      return res.end(readFileSync(dosya));
    }
    // The page itself is given only to a signed-in member: a stranger gets the sign-in page and nothing of the program.
    if (yol === "/" || yol === "/index.html") {
      if (!kisi) return yanit(res, 200, GIRIS_SAYFASI("Devam etmek için ofis ekibindeki Google hesabınızla giriş yapın."));
      // signed in, but the office account has not approved yet: say so plainly instead of opening an empty program
      if (!(await ofis.oku())) {
        return yoneticiMi(kisi)
          ? yanit(res, 200, SAYFA_KABUGU("Son bir adım: ofis Google hesabının Drive'a ve takvime erişimini bir kez onaylayın. Bunu yalnız yönetici yapar.", DUGME("/aktarici/giris", "Ofis bağlantısını onayla")))
          : yanit(res, 200, SAYFA_KABUGU("Ofis bağlantısı henüz kurulmadı. Yöneticiniz onayladığında program açılacak.", DUGME("/", "Yeniden dene")));
      }
      if (!existsSync(sayfa)) return yanit(res, 503, "<p>Sayfa henüz derlenmedi (npm run build).</p>");
      // compressed once, tagged, and answered 304 when the browser's copy is current (5.13)
      const sy = sayfaYaniti(kurulumEkle(readFileSync(sayfa, "utf8")), req.headers);
      res.writeHead(sy.kod, sy.basliklar);
      return res.end(sy.govde ?? undefined);
    }
    if (yol === `${KOK}/durum`) {
      return yanit(res, 200, { aktarici: true, kurulu: Boolean(a.istemciId && a.istemciSirri), giris: Boolean(await ofis.oku()), baglanti: kisi ? (a.baglanti ?? null) : null, kisi, yonetici: kisi ? yoneticiMi(kisi) : false });
    }
    if (!a.istemciId || !a.istemciSirri) return yanit(res, 503, "<p>Aktarıcı kurulmadı: istemci kimliği ve sırrı yok.</p>");
    // A member signs in: identity only (no access to their Drive, mail or calendar is asked).
    if (yol === `${KOK}/oturum/giris`) return googleaGit("kisi", "openid email", { prompt: "select_account" });
    if (yol === `${KOK}/klasorler`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
      const is = klasorBagla({ depo: tabloDepo, iste: driveIste, ortam: a.dbOrtam ?? OFIS_ORTAMI, baglanti: a.baglanti });
      if ((req.method ?? "GET") === "GET") {
        const s = await is.liste();
        if (!s.ok) return yanit(res, 200, SAYFA_KABUGU(KLASOR_NEDENI[s.kod] ?? `Okunamadı (${s.kod}).`, DUGME("/", "Programa dön")));
        return yanit(res, 200, SAYFA_KABUGU("Programın Drive klasörleri. Yeni klasörün bağlantısını yapıştırıp Bağla’ya basın. Drive’da hiçbir şey değişmez.", `${s.klasorler.map(KLASOR_SATIRI).join("")}${DUGME("/", "Programa dön")}`));
      }
      if (req.method !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      const form = new URLSearchParams((await govdeOku(req)).toString("utf8"));
      const s = await is.bagla(kisi, form.get("rol") ?? "", form.get("klasor") ?? "");
      if (s.ok) kokler = null; // the next request reads the new folders
      olay("klasor_bagla", kisi, { sonuc: s.ok ? "tamam" : s.kod });
      return yanit(res, 200, SAYFA_KABUGU(s.ok ? `Bağlandı: ${KACIS(form.get("rol"))} → ${KACIS(s.ad)}` : (KLASOR_NEDENI[s.kod] ?? `Bağlanamadı (${s.kod}).`), DUGME(`${KOK}/klasorler`, "Klasörlere dön")));
    }
    // Signing out changes state, so it is a POST from the page itself (the Origin check above): a link, a prefetch or an image on
    // another site cannot sign anybody out. A GET only shows the button. The session is ended on the server too, not only in the browser.
    if (yol === `${KOK}/oturum/cikis`) {
      if ((req.method ?? "GET") === "GET") return yanit(res, 200, SAYFA_KABUGU("Çıkış yapmak istiyor musunuz?", `<form method="post" action="${KOK}/oturum/cikis"><button class="dugme" type="submit" style="width:100%;border:0;font:inherit;font-weight:600;cursor:pointer">Çıkış yap</button></form>`));
      if (req.method !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      if (oturum?.s) {
        kapaliOturumlar.set(oturum.s, oturum.b);
        await iptalKaydet();
      }
      if (kisi) olay("cikis", kisi, {});
      res.writeHead(303, { location: "/", "set-cookie": cerez("", 0) });
      return res.end();
    }
    // "Sign out everywhere" for oneself, and a yönetici ending somebody's sessions at once
    if (yol === `${KOK}/oturum/hepsini-kapat` || yol === `${KOK}/oturum/iptal`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      if (req.method !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      let hedefKisi = kisi;
      if (yol.endsWith("/iptal")) {
        if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
        let g = null;
        try {
          g = JSON.parse((await govdeOku(req)).toString("utf8") || "{}");
        } catch {
          /* refused below */
        }
        hedefKisi = typeof g?.eposta === "string" && /^[^\s@]+@[^\s@]+$/.test(g.eposta.trim()) && g.eposta.length <= 200 ? kucuk(g.eposta) : "";
        if (!hedefKisi) return yanit(res, 400, { kod: "eposta_gecersiz" });
      }
      await oturumlariIptalEt(hedefKisi);
      olay("oturum_iptal", kisi, { hedef: hedefKisi });
      return yanit(res, 200, { iptal: true }, hedefKisi === kucuk(kisi) ? { "set-cookie": cerez("", 0) } : {});
    }
    // The office account approves once; only an owner named in the settings may start it.
    if (yol === `${KOK}/giris`) {
      if (!kisi || !yoneticiMi(kisi)) return yanit(res, 403, GIRIS_SAYFASI("Ofis bağlantısını yalnız yönetici yenileyebilir."));
      return googleaGit("ofis", [...KAPSAMLAR, ...OFIS_KAPSAMLARI_EK].join(" "), { access_type: "offline", prompt: "consent" });
    }
    if (yol === `${KOK}/geri`) {
      const kod = u.searchParams.get("code");
      // the state must be ours (signature), unexpired, unused and the one this browser started (its cookie)
      let tur = null;
      const [sGovde, sImza] = String(u.searchParams.get("state") ?? "").split(".");
      try {
        const beklenen = createHmac("sha256", a.oturumSirri).update(sGovde ?? "").digest();
        const gelen = Buffer.from(sImza ?? "", "base64url");
        if (gelen.length === beklenen.length && timingSafeEqual(gelen, beklenen)) {
          const o = JSON.parse(Buffer.from(sGovde, "base64url").toString("utf8"));
          const kayit = durumlar.get(o.r);
          if (kayit && kayit.bitis === o.b && o.b > simdiMs && kayit.tur === o.t && cerezOku(req.headers.cookie, "kcd_s") === o.r) {
            tur = kayit.tur;
            durumlar.delete(o.r);
          }
        }
      } catch {
        /* an unreadable state is no state */
      }
      if (!kod || !tur) return yanit(res, 400, GIRIS_SAYFASI("Google girişi tamamlanmadı. Yeniden deneyin."));
      const g = await jetonIste({ grant_type: "authorization_code", code: kod, redirect_uri: yonlendirme });
      // who Google says signed in (the id_token comes straight from Google's token endpoint over TLS; never accepted from a browser)
      let k = null;
      try {
        k = JSON.parse(Buffer.from(String(g?.id_token ?? "").split(".")[1] ?? "", "base64url").toString("utf8"));
      } catch {
        /* no identity → refused below */
      }
      const eposta = k && k.aud === a.istemciId && k.email_verified === true ? kucuk(k.email) : "";
      if (tur === "kisi") {
        if (!eposta || !(await izinliMi(eposta))) {
          olay("giris_red", eposta || null, {});
          return yanit(res, 403, GIRIS_SAYFASI("Bu Google hesabı ofis ekibinde kayıtlı değil. Yöneticinizden EKİP listesine eklemesini isteyin."));
        }
        olay("giris", eposta, {});
        res.writeHead(302, { location: "/", "set-cookie": [cerez(oturumImzala(a.oturumSirri, eposta, simdiMs + OTURUM_MUTLAK_MS, { i: simdiMs, g: simdiMs + OTURUM_BOSTA_MS, s: randomBytes(12).toString("base64url") }), OTURUM_MUTLAK_MS / 1000), durumCerezi("", 0)] });
        return res.end();
      }
      if (!kisi || !yoneticiMi(kisi)) return yanit(res, 403, GIRIS_SAYFASI("Ofis bağlantısını yalnız yönetici yenileyebilir."));
      if (!g?.refresh_token) return yanit(res, 400, "<p>Google kalıcı izin vermedi. Yeniden deneyin.</p>");
      // audit R-11: the approval is for the office's own Google account; a personal account must not become "the office"
      if (a.ofisHesabi) {
        if (eposta !== kucuk(a.ofisHesabi)) {
          olay("ofis_onay_red", kisi, { gelen: eposta || null });
          return yanit(res, 403, GIRIS_SAYFASI("Bu onay, büronun Google hesabıyla verilmedi. Büro hesabıyla yeniden onaylayın."));
        }
      } else olay("ofis_hesabi_tanimsiz", kisi, { onaylanan: eposta || null });
      await ofis.yaz(g.refresh_token);
      erisim = { deger: g.access_token, bitis: Date.now() + (g.expires_in ?? 3600) * 1000 };
      res.writeHead(302, { location: "/" });
      return res.end();
    }

    if (yol === KOK + "/oran/kural-durumu") {
      if (!kisi) return yanit(res,401,{kod:"giris_yok"});
      if (req.method !== "GET") return yanit(res,405,{kod:"yontem_yok"});
      try { await oranYukle(); } catch { return yanit(res,503,{kod:"oran_deposu"}); }
      const incelemeler = Object.values(oran.yayinlar).filter(y => y.acikIs).map(y =>
        ({gruplar:y.gruplar ?? [], not:y.acikIs.not}));
      return yanit(res,200,{incelemeler});
    }
    // ---- official rates: the yönetici adds the key and may ask now; proposals are never written into a table here ----
    if (yol === `${KOK}/oran/yayin-incele` || yol === `${KOK}/oran/anahtar` || yol === `${KOK}/oran/durum` || yol === `${KOK}/oran/kontrol`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      const yontem = req.method ?? "GET";
      // Contract C-3.6: a member may read a summary of the pending figures (table names and counts, last check), nothing else.
      const sadeceOzet = !yoneticiMi(kisi) && yol === `${KOK}/oran/durum` && yontem === "GET";
      if (!sadeceOzet && !yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
      try { if (!oran.calisiyor) await oranYukle(); } catch { return yanit(res,503,{kod:"oran_deposu"}); }
      if (sadeceOzet) {
        const sayac = new Map();
        for (const x of oran.oneriler) sayac.set(x.tablo, (sayac.get(x.tablo) ?? 0) + 1);
        return yanit(res, 200, { ozet: { tablolar: [...sayac].map(([ad, bekleyen]) => ({ ad, bekleyen })), sonKontrol: oran.sonKontrol ?? "" } });
      }
      const durum = async () => {
        const o = await anahtarlar.ozet(ORAN_ANAHTARI);
        const okunan = [...new Set(oran.oneriler.map(x => x.tablo))];
        return { acik: true, eksikKaynaklar:oran.eksikKaynaklar, anahtarli: Boolean(o), yayinlar:Object.values(oran.yayinlar), asgariHata: oran.asgariHata, okunan, son4: o?.son4 ?? "", sonKontrol: oran.sonKontrol, hata: oran.hata, oneriler: oran.oneriler };
      };
      if (yol === `${KOK}/oran/durum`) {
        if (yontem !== "GET") return yanit(res,405,{kod:"yontem_yok"});
        if (u.searchParams.get("kesin") === "1") {
          if (oran.calisiyor) await oran.calisiyor;
          if (kaliciOran) { oranOkundu = 0; try { await oranYukle(); } catch { return yanit(res,503,{kod:"oran_deposu"}); } }
          const officeDay = new Intl.DateTimeFormat("sv-SE", { timeZone:"Europe/Istanbul" });
          if (!oran.sonKontrol || officeDay.format(new Date(oran.sonKontrol)) !== officeDay.format(Date.now()))
            return yanit(res,409,{kod:"yeniden_kontrol"});
        }
        return yanit(res,200,await durum());
      }
      if (yontem !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      let g = null;
      try {
        g = JSON.parse((await govdeOku(req)).toString("utf8") || "{}");
      } catch {
        /* handled below */
      }
      if (yol === `${KOK}/oran/anahtar`) {
        const k = typeof g?.anahtar === "string" ? g.anahtar.trim() : "";
        if (k.length < 8 || k.length > 200 || /\s/.test(k)) return yanit(res, 400, { kod: "anahtar_bicimi" });
        await anahtarlar.koy(ORAN_ANAHTARI, { saglayici: "tcmb", anahtar: k, ad: "TCMB EVDS", model: "", tarih: new Date().toISOString().slice(0, 10) });
        oran.sonKontrol = null;
        oran.hata = null;
        oran.oneriler = [];
        return yanit(res, 200, await durum());
      }
      if (yol === KOK + "/oran/yayin-incele") {
        if (oran.calisiyor) await oran.calisiyor;
        const kayit=Object.hasOwn(oran.yayinlar,g?.tablo) ? oran.yayinlar[g.tablo] : null;
        if (!kayit || kayit.hata || !kayit.surum || kayit.surum!==g?.surum) return yanit(res,409,{kod:"cakisma"});
        const eylem = g?.eylem ?? "incele";
        const not = typeof g?.not === "string" ? g.not.trim() : "";
        if (!["incele","kural","coz"].includes(eylem) || (eylem !== "incele" && (!not || not.length > 500)))
          return yanit(res,400,{kod:"inceleme_bilgisi"});
        if (kayit.acikIs ? eylem !== "coz" : eylem === "coz")
          return yanit(res,409,{kod:"bekleyen_yontem"});
        const oncekiKayit = { ...kayit };
        const tarih = new Date().toISOString();
        if (eylem === "kural") kayit.acikIs = {not,kim:kisi,tarih,surum:kayit.surum};
        if (eylem === "coz") {
          kayit.sonCozum = {istek:kayit.acikIs, not, kim:kisi, tarih, surum:kayit.surum};
          delete kayit.acikIs;
        }
        kayit.kabul=kayit.pasaj; kayit.inceleyen=kisi; kayit.inceleme=tarih;
        try { await oranKaydet(); } catch {
          oran.yayinlar[g.tablo] = oncekiKayit;
          return yanit(res,409,{kod:"oran_kayit_cakismasi"});
        }
        return yanit(res,200,await durum());
      }
      const mevcut = g && typeof g.mevcut === "object" && g.mevcut !== null && !Array.isArray(g.mevcut) ? g.mevcut : undefined;
      await oranKontrol();
      const son = await durum();
      if (mevcut) son.oneriler = yeniOneriler(mevcut, son.oneriler.filter(x => x.tablo !== "asgari-ucret")).concat(son.oneriler.filter(x => x.tablo === "asgari-ucret"));
      return yanit(res, 200, son);
    }

    // ---- model keys and the model itself: signed-in members only ----
    if (yol === `${KOK}/anahtar` || yol === `${KOK}/anahtar/modeller` || yol === `${KOK}/anahtar/dene` || yol === `${KOK}/model` || yol === `${KOK}/kullanim`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      const yontem = req.method ?? "GET";
      const govdeJson = async () => {
        try {
          return JSON.parse((await govdeOku(req)).toString("utf8") || "{}");
        } catch {
          return null;
        }
      };
      if (yol === `${KOK}/kullanim`) {
        if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
        return yanit(res, 200, { kullanim: [...kullanim].map(([k, v]) => ({ gun: k.split("|")[0], kisi: k.split("|")[1], ...v })) });
      }
      const hataDurumu = (kod) => (kod === "anahtar_red" ? 401 : kod === "limit" ? 429 : kod === "model_reddetti" || kod === "model_yok" || kod === "model_sec" ? 422 : kod === "zaman_asimi" ? 504 : 502);
      const kapsam = u.searchParams.get("kapsam") === "ofis" ? "ofis" : "kendi";
      const kim = kapsam === "ofis" ? "ofis" : kisi;
      if (yol === `${KOK}/anahtar`) {
        if (yontem === "GET") {
          // an unreadable store is said, not refused: the screens also learn from this answer who is a yönetici
          const okunamadi = await anahtarlar.denetle().then(() => false, () => true);
          return yanit(res, 200, { ...(okunamadi ? { kasaOkunamadi: true } : {}), kendi: await anahtarlar.ozet(kisi), ofis: await anahtarlar.ozet("ofis"), kendiListe: await anahtarlar.ozetler(kisi), ofisListe: await anahtarlar.ozetler("ofis"), azami: ANAHTAR_AZAMI, yonetici: yoneticiMi(kisi), eforlar: EFORLAR, saglayicilar: Object.entries(SAGLAYICILAR).map(([id, v]) => ({ id, ad: v.ad })) });
        }
        if (kapsam === "ofis" && !yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
        const kimlik = (x) => (typeof x === "string" && /^[A-Za-z0-9]{1,16}$/.test(x) ? x : undefined);
        if (yontem === "DELETE" || yontem === "PUT") olay("anahtar_degisti", kisi, { kapsam, islem: yontem === "DELETE" ? "sil" : "koy" });
        if (yontem === "DELETE") {
          // ?id= removes that one key; without it, every key of this owner
          const id = u.searchParams.get("id");
          if (id !== null && !kimlik(id)) return yanit(res, 400, { kod: "anahtar_yok" });
          const silindi = await anahtarlar.sil(kim, id ?? undefined);
          return id !== null && !silindi ? yanit(res, 404, { kod: "anahtar_yok" }) : yanit(res, 200, { silindi: true, liste: await anahtarlar.ozetler(kim) });
        }
        if (yontem !== "PUT") return yanit(res, 405, { kod: "yontem_yok" });
        const g = await govdeJson();
        // only the model changes: the key stays where it is
        if (g && g.anahtar === undefined && typeof g.model === "string") {
          const m = g.model.trim();
          if (!m || m.length > 200) return yanit(res, 400, { kod: "model_yok" });
          return (await anahtarlar.modelSec(kim, m, kimlik(g.id))) ? yanit(res, 200, { kaydedildi: true, ozet: await anahtarlar.ozet(kim), liste: await anahtarlar.ozetler(kim) }) : yanit(res, 409, { kod: "anahtar_yok" });
        }
        const a2 = typeof g?.anahtar === "string" ? g.anahtar.trim() : "";
        if (a2.length < 20 || a2.length > 400 || /\s/.test(a2)) return yanit(res, 400, { kod: "anahtar_bicimi" });
        const saglayici = typeof g.saglayici === "string" && g.saglayici in SAGLAYICILAR ? g.saglayici : saglayiciTani(a2);
        if (!saglayici) return yanit(res, 400, { kod: "saglayici_sec" });
        const kayit = { saglayici, anahtar: a2, ad: typeof g.ad === "string" ? g.ad.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 40) : "", model: typeof g.model === "string" ? g.model.trim().slice(0, 200) : (SAGLAYICILAR[saglayici].model ?? ""), tarih: new Date().toISOString().slice(0, 10) };
        if (saglayici === "diger") {
          // another address means the relay calls a place nobody vetted: owners only, and never a private one
          if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
          if (typeof g.taban !== "string" || !tabanGecerli(g.taban.trim()) || !(await tabanDogrula(g.taban.trim(), cozucu)).ok) return yanit(res, 400, { kod: "adres_gecersiz" });
          kayit.taban = g.taban.trim();
        }
        // "ekle": beside the keys already there; without it the old behaviour, this key replaces what the owner had
        if (g.ekle === true) {
          const e = await anahtarlar.ekle(kim, kayit);
          if (e.kod) return yanit(res, 409, { kod: e.kod });
          return yanit(res, 200, { kaydedildi: true, id: e.id, ozet: await anahtarlar.ozet(kim), liste: await anahtarlar.ozetler(kim) });
        }
        await anahtarlar.koy(kim, kayit);
        return yanit(res, 200, { kaydedildi: true, ozet: await anahtarlar.ozet(kim), liste: await anahtarlar.ozetler(kim) });
      }
      /**
       * The key a request names: "kendi:<id>" is one of this person's own, "ofis:<id>" one of the office's. Nobody can
       * name another person's key. No name = the person's first key, else the office's first.
       */
      const anahtarBul = async (ref) => {
        const m = typeof ref === "string" ? /^(kendi|ofis):([A-Za-z0-9]{1,16})$/.exec(ref) : null;
        if (ref !== undefined && ref !== null && ref !== "" && !m) return null;
        if (m) return anahtarlar.al(m[1] === "ofis" ? "ofis" : kisi, m[2]);
        return (await anahtarlar.al(kisi)) ?? (await anahtarlar.al("ofis"));
      };
      if (yol === `${KOK}/anahtar/modeller` || yol === `${KOK}/anahtar/dene`) {
        const d = yontem === "POST" ? ((await govdeJson()) ?? {}) : {};
        const ham = await anahtarBul(yontem === "POST" ? d.anahtar : u.searchParams.get("anahtar") ?? undefined);
        if (!ham) return yanit(res, 409, { kod: "anahtar_yok" });
        const kayit = tam(ham);
        try {
          if (yol.endsWith("/modeller")) {
            // every key this person may use, each with its own model list; a list that cannot be fetched is empty, not an error
            const grup = async (kapsam, k) => {
              const t = tam(k);
              let modeller = [];
              try { modeller = await modelListesiGuvenli(t); } catch { /* shown as a key without models */ }
              return { anahtar: `${kapsam}:${k.id}`, kapsam, ad: k.ad || SAGLAYICILAR[t.saglayici]?.ad || t.saglayici, saglayici: t.saglayici, son4: String(k.anahtar).slice(-4), varsayilan: t.model || SAGLAYICILAR[t.saglayici]?.model || "", modeller };
            };
            // every list is asked at the same moment, so the whole answer waits at most one limit (16-S-04)
            const [kendiG, ofisG, anaModeller] = await Promise.all([
              (async () => Promise.all((await anahtarlar.ozetler(kisi)).map(async (o) => grup("kendi", await anahtarlar.al(kisi, o.id)))))(),
              (async () => Promise.all((await anahtarlar.ozetler("ofis")).map(async (o) => grup("ofis", await anahtarlar.al("ofis", o.id)))))(),
              modelListesiGuvenli(kayit),
            ]);
            const hepsiK = [...kendiG, ...ofisG];
            return yanit(res, 200, { saglayici: kayit.saglayici, varsayilan: kayit.model || SAGLAYICILAR[kayit.saglayici]?.model || "", eforlar: EFORLAR, modeller: anaModeller, gruplar: hepsiK });
          }
          if (yontem !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
          // a key test is a model call too: it counts against the same limits
          const izin = kota.modelIzni({ kisi, istemBayt: 40 });
          if (!izin.ok) return yanit(res, izin.durum, { kod: izin.kod, ...(izin.bekle ? { bekle: izin.bekle } : {}) });
          try {
            const y = await sorKayitla(kayit, "Yalnız şu kelimeyi yaz: tamam", d.model, kota.eforSinirla(d.efor, yoneticiMi(kisi)));
            return yanit(res, 200, { calisiyor: true, model: y.model });
          } finally {
            izin.birak();
          }
        } catch (e) {
          const kod = e && typeof e.kod === "string" ? e.kod : "ulasilamadi";
          return yanit(res, hataDurumu(kod), { kod });
        }
      }
      if (yontem !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
      const g = await govdeJson();
      if (!g || typeof g.istem !== "string" || !g.istem.trim()) return yanit(res, 400, { kod: "istem_yok" });
      const acik = acikNumara(g.istem);
      if (acik) {
        olay("numara_red", kisi, { kod: acik });
        return yanit(res, 400, { kod: "gizlenmemis_numara" });
      }
      const kayit = await anahtarBul(g.anahtar);
      if (!kayit) return yanit(res, 409, { kod: "anahtar_yok" });
      // audit R-05: per-person limits (calls a minute and a day, size of the question, at the same time) and the effort a member may use
      const izin = kota.modelIzni({ kisi, istemBayt: Buffer.byteLength(g.istem) });
      if (!izin.ok) {
        olay("kota_red", kisi, { kod: izin.kod });
        return yanit(res, izin.durum, { kod: izin.kod, ...(izin.bekle ? { bekle: izin.bekle } : {}) });
      }
      g.efor = kota.eforSinirla(g.efor, yoneticiMi(kisi), g.is);
      const say = (y) => {
        const k = `${new Date().toISOString().slice(0, 10)}|${kisi}`;
        const o = kullanim.get(k) ?? { cagri: 0, girdi: 0, cikti: 0 };
        kullanim.set(k, { cagri: o.cagri + 1, girdi: o.girdi + (y.kullanim?.girdi ?? 0), cikti: o.cikti + (y.kullanim?.cikti ?? 0) });
      };
      if (g.akis === true) {
        // one JSON object per line: {"p": piece} as the answer is written, {"c":1} while it is silent, then
        // {"bitti":true,"model":…} or {"kod":…}. The status is 200 from the first byte; the last line says how it ended.
        res.writeHead(200, { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no", "x-content-type-options": "nosniff" });
        const satir = (o) => { if (!res.writableEnded) res.write(`${JSON.stringify(o)}\n`); };
        const kes = new AbortController();
        res.on("close", () => { if (!res.writableEnded) kes.abort(); });
        let yazildi = false;
        const nabiz = setInterval(() => satir({ c: 1 }), 10_000);
        satir({ c: 1 });
        try {
          let sonDusun = 0;
          const dusun = () => { if (Date.now() - sonDusun > 2000) { sonDusun = Date.now(); satir({ d: 1 }); } };
          const y = await sorKayitla(kayit, g.istem, g.model, g.efor, { yaz: (p) => { yazildi = true; satir({ p }); }, dusun, sinyal: kes.signal });
          say(y);
          satir({ bitti: true, model: y.model });
        } catch (e) {
          const kod = e && typeof e.kod === "string" ? e.kod : "ulasilamadi";
          if (!yazildi && SAGLAYICI_YANITSIZ.has(kod)) izin.geriVer();
          satir({ kod });
        } finally {
          clearInterval(nabiz);
          izin.birak();
          res.end();
        }
        return;
      }
      try {
        const y = await sorKayitla(kayit, g.istem, g.model, g.efor);
        say(y);
        return yanit(res, 200, { text: y.text, model: y.model });
      } catch (e) {
        const kod = e && typeof e.kod === "string" ? e.kod : "ulasilamadi";
        if (SAGLAYICI_YANITSIZ.has(kod)) izin.geriVer();
        return yanit(res, hataDurumu(kod), { kod });
      } finally {
        izin.birak();
      }
    }

    // ---- Resmî Gazete: the day's public issue page, fetched once and kept; the page itself picks the titles out ----
    if (yol === `${KOK}/gazete`) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      const istenen = u.searchParams.get("gun") ?? "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(istenen)) return yanit(res, 400, { kod: "gazete_okunamadi" });
      // an issue is kept under ITS OWN date. A day with no issue (not out yet, or a holiday) is remembered for ten minutes, so the
      // page asks again later instead of showing yesterday's issue as today's until the service restarts
      let gun = istenen;
      for (let i = 0; i < 6; i++) {
        if (gazeteler.has(gun)) return yanit(res, 200, gazeteler.get(gun));
        const [yil, ay, no] = gun.split("-");
        if (!((gazeteYok.get(gun) ?? 0) > simdi() - 600_000)) {
          try {
            const y = await getir(`https://www.resmigazete.gov.tr/eskiler/${yil}/${ay}/${yil}${ay}${no}.htm`, { signal: AbortSignal.timeout(20_000) });
            if (y.status === 200) {
              const bayt = Buffer.from(await y.arrayBuffer()).subarray(0, 2_000_000);
              const sonuc = { tarih: gun, govde: bayt.toString("base64") };
              gazeteler.set(gun, sonuc);
              gazeteYok.delete(gun);
              if (gazeteler.size > 12) gazeteler.delete(gazeteler.keys().next().value);
              return yanit(res, 200, sonuc);
            }
            gazeteYok.set(gun, simdi());
          } catch {
            return yanit(res, 502, { kod: "gazete_okunamadi" });
          }
        }
        gun = new Date(new Date(`${gun}T12:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10);
      }
      return yanit(res, 404, { kod: "gazete_yok" });
    }

    // ---- case-law search: one machine of the office holds the decisions; this is its only door ----
    if (yol.startsWith(`${KOK}/ictihat/`)) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      const taban = (process.env.KCD_ICTIHAT_ADRES ?? a.ictihatAdres ?? "").replace(/\/$/, "");
      const anahtar = process.env.KCD_ICTIHAT_ANAHTARI ?? a.ictihatAnahtari ?? "";
      if (!taban || !anahtar) return yanit(res, 503, { kod: "ictihat_yok" });
      // the machine is switched ON and OFF by hand (ictihatUyku.mjs): the heartbeat and `makine` only report; only a person's
      // press on `makine/ac` or `makine/kapat` starts or stops it. Nothing else here ever touches the machine.
      if (yol === `${KOK}/ictihat/uyan`) {
        if ((req.method ?? "GET") !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
        return yanit(res, 200, await uyku.durum({ taban, anahtar }));
      }
      if (yol === `${KOK}/ictihat/makine`) {
        if ((req.method ?? "GET") !== "GET") return yanit(res, 405, { kod: "yontem_yok" });
        return yanit(res, 200, await uyku.durum({ taban, anahtar }));
      }
      if (yol === `${KOK}/ictihat/makine/ac` || yol === `${KOK}/ictihat/makine/kapat`) {
        if ((req.method ?? "GET") !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
        // audit R-05: stopping the machine under people who search is the yönetici's; starting it is any member's, a few times each
        if (yol.endsWith("/kapat")) {
          if (!yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
          olay("makine_kapat", kisi, {});
          return yanit(res, 200, await uyku.durdur({ taban, anahtar }));
        }
        const acIzni = kota.makineAcIzni(kisi);
        if (!acIzni.ok) {
          olay("kota_red", kisi, { kod: acIzni.kod });
          return yanit(res, acIzni.durum, { kod: acIzni.kod, bekle: acIzni.bekle });
        }
        olay("makine_ac", kisi, {});
        return yanit(res, 200, await uyku.ac({ taban, anahtar }));
      }
      const uc = yol.slice(`${KOK}/ictihat`.length);
      const yontem = req.method ?? "GET";
      // members search and read; which sources are loaded is the owner's business
      const okuma = yontem === "GET" && ["/ara", "/karar", "/durum", "/kaynaklar"].includes(uc);
      // any member adds a decision (the relay reads a file's text and records who); only the yönetici withdraws one, loads or updates a source
      const ekleme = yontem === "POST" && uc === "/karar";
      const yonetim = yontem === "POST" && (["/indir", "/kaldir", "/guncelle"].includes(uc) || /^\/karar\/[A-Za-z0-9_:%-]{1,60}\/arsivle$/.test(uc));
      if (!okuma && !yonetim && !ekleme) return yanit(res, 404, { kod: "adres_yok" });
      if (yonetim && !yoneticiMi(kisi)) return yanit(res, 403, { kod: "yonetici_degil" });
      if (yonetim) olay("ictihat_yonetim", kisi, { yol: uc.replace(/\/karar\/[^/]+\/arsivle$/, "/karar/…/arsivle") });
      try {
        let govde = yonetim ? await govdeOku(req) : undefined;
        // who withdraws a decision is the signed-in person, never what the browser says (audit R-14)
        if (yonetim && /\/arsivle$/.test(uc)) govde = Buffer.from(JSON.stringify({ kim: kisi }));
        let cikarilan = "";
        if (ekleme) {
          let g = null;
          try {
            g = JSON.parse((await govdeOku(req)).toString("utf8"));
          } catch {
            /* refused below */
          }
          if (!g || typeof g !== "object" || Array.isArray(g)) return yanit(res, 400, { kod: "istek_bozuk" });
          let metin = typeof g.metin === "string" ? g.metin : "";
          if (!metin.trim()) {
            if (typeof g.dosyaId === "string" && /^[A-Za-z0-9_-]{10,}$/.test(g.dosyaId)) {
              const o = await metinOku(g.dosyaId);
              if (o.kisaltildi) return yanit(res, 422, { kod: "buyuk" });
              metin = cikarilan = o.metin;
            } else if (g.dosya && typeof g.dosya.icerik === "string") {
              // the size is judged before the text is decoded into memory
              if (g.dosya.icerik.length > Math.ceil((DOSYA_SINIRI * 4) / 3) + 8) throw { kod: "buyuk" };
              metin = cikarilan = await yuklemedenMetin(Buffer.from(g.dosya.icerik, "base64"), String(g.dosya.ad ?? ""), String(g.dosya.mime ?? ""));
            }
          }
          const kunye = g.kunye && typeof g.kunye === "object" && !Array.isArray(g.kunye) ? g.kunye : {};
          govde = Buffer.from(JSON.stringify({ metin, kunye, dosyaNo: String(g.dosyaNo ?? "").slice(0, 60), kim: kisi }));
        }
        const y = await getir(`${taban}${uc}${u.search}`, { method: yontem, headers: { authorization: `Bearer ${anahtar}`, ...(yonetim || ekleme ? { "content-type": "application/json" } : {}) }, ...(govde && govde.length ? { body: govde } : {}) });
        let b = Buffer.from(await y.arrayBuffer());
        // the preview hands the text read from a file back, so the page adds exactly what it showed without reading the file again
        if (cikarilan && y.status === 200 && u.searchParams.get("onizle") === "1") {
          try {
            b = Buffer.from(JSON.stringify({ ...JSON.parse(b.toString("utf8")), metin: cikarilan }));
          } catch {
            /* sent as it came */
          }
        }
        res.writeHead(y.status === 401 ? 502 : y.status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
        return res.end(b);
      } catch (e) {
        if (e && typeof e.kod === "string") return yanit(res, e.kod === "izin_yok" ? 403 : e.kod === "klasor_yok" ? 400 : e.kod === "okunamadi" || e.kod === "buyuk" ? 422 : 502, { kod: e.kod });
        // not reachable: the machine is off or still coming up; this only reports, it never starts the machine
        if (uyku.ayarli() && (await uyku.durum({})).durum !== "bilinmiyor") return yanit(res, 503, { kod: "ictihat_uyuyor" });
        return yanit(res, 502, { kod: "ictihat_ulasilamadi" });
      }
    }

    // ---- documents in the office's Drive folders: signed-in members, read only here ----
    if (yol.startsWith(`${KOK}/belge/`)) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      try {
        if ((req.method ?? "GET") !== "GET") {
          const red = await bakimRedi(res);
          if (red !== null) return red;
        }
        // the one write: a NEW file into a folder the office may write (never a replace, never a delete, never AYH)
        if (yol === `${KOK}/belge/kaydet`) {
          if ((req.method ?? "GET") !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
          let g = null;
          try {
            g = JSON.parse((await govdeOku(req)).toString("utf8"));
          } catch {
            /* refused below */
          }
          const klasor = /\/folders\/([A-Za-z0-9_-]{10,})/.exec(String(g?.klasor ?? ""))?.[1] ?? String(g?.klasor ?? "").trim();
          const ad = String(g?.ad ?? "").replace(/[\\/\u0000-\u001f]/g, " ").trim().slice(0, 200);
          if (!/^[A-Za-z0-9_-]{10,}$/.test(klasor)) return yanit(res, 400, { kod: "klasor_yok" });
          if (!ad || typeof g?.icerik !== "string") return yanit(res, 400, { kod: "belge_bos" });
          const kok = await kokuBul(klasor);
          if (!kok) return yanit(res, 403, { kod: "izin_yok" });
          if (!kok.yazma) return yanit(res, 403, { kod: "salt_okunur" });
          const bayt = Buffer.from(g.icerik, "base64");
          if (bayt.length === 0) return yanit(res, 400, { kod: "belge_bos" });
          if (bayt.length > DOSYA_SINIRI) return yanit(res, 422, { kod: "buyuk" });
          const sinir = `kcd${randomBytes(12).toString("hex")}`;
          const mime = /^[\w.+-]+\/[\w.+-]+$/.test(String(g.mime ?? "")) ? g.mime : "application/octet-stream";
          const govde = Buffer.concat([
            Buffer.from(`--${sinir}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: ad, parents: [klasor] })}\r\n--${sinir}\r\nContent-Type: ${mime}\r\n\r\n`, "utf8"),
            bayt,
            Buffer.from(`\r\n--${sinir}--`, "utf8"),
          ]);
          const y = await driveIste("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink&supportsAllDrives=true", { method: "POST", headers: { "content-type": `multipart/related; boundary=${sinir}` }, body: govde });
          if (y.status === 404) return yanit(res, 404, { kod: "klasor_bulunamadi" });
          if (y.status !== 200) return yanit(res, 502, { kod: "baglanti_yok" });
          const f = await y.json();
          return yanit(res, 200, { id: f.id, name: f.name ?? ad, mimeType: f.mimeType ?? mime, webViewLink: f.webViewLink ?? `https://drive.google.com/file/d/${f.id}/view` });
        }
        // a NEW folder (and, if asked, its standard subfolders) under a folder the office may write. Asking twice for the
        // same name gives the folder that is already there: a müvekkil or dosya never gets two folders.
        if (yol === `${KOK}/belge/klasor`) {
          if ((req.method ?? "GET") !== "POST") return yanit(res, 405, { kod: "yontem_yok" });
          let g = null;
          try {
            g = JSON.parse((await govdeOku(req)).toString("utf8"));
          } catch {
            /* refused below */
          }
          const ustId = /\/folders\/([A-Za-z0-9_-]{10,})/.exec(String(g?.ust ?? ""))?.[1] ?? String(g?.ust ?? "").trim();
          const adTemiz = (x) => String(x ?? "").replace(/[\\/\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
          const ad = adTemiz(g?.ad);
          const altlar = Array.isArray(g?.alt) ? g.alt.map(adTemiz).filter(Boolean).slice(0, 8) : [];
          if (!/^[A-Za-z0-9_-]{10,}$/.test(ustId)) return yanit(res, 400, { kod: "klasor_yok" });
          if (!ad) return yanit(res, 400, { kod: "belge_bos" });
          const kok = await kokuBul(ustId);
          if (!kok) return yanit(res, 403, { kod: "izin_yok" });
          if (!kok.yazma) return yanit(res, 403, { kod: "salt_okunur" });
          const bulYaDaAc = async (ebeveyn, isim) => {
            const q = `'${ebeveyn}' in parents and name = '${tirnak(isim)}' and mimeType = '${KLASOR}' and trashed = false`;
            const v = await driveIste(`${DRIVE}?q=${encodeURIComponent(q)}&fields=${encodeURIComponent("files(id,name)")}&pageSize=2&supportsAllDrives=true&includeItemsFromAllDrives=true`);
            if (v.status !== 200) throw { kod: v.status === 404 ? "klasor_bulunamadi" : "baglanti_yok" };
            const var_ = ((await v.json()).files ?? [])[0];
            if (var_) return { id: var_.id, ad: var_.name ?? isim, yeni: false };
            const y = await driveIste(`${DRIVE}?fields=id,name&supportsAllDrives=true`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: isim, mimeType: KLASOR, parents: [ebeveyn] }) });
            if (y.status !== 200) throw { kod: y.status === 404 ? "klasor_bulunamadi" : "baglanti_yok" };
            const f = await y.json();
            return { id: f.id, ad: f.name ?? isim, yeni: true };
          };
          const ana = await bulYaDaAc(ustId, ad);
          const alt = [];
          for (const isim of altlar) alt.push(await bulYaDaAc(ana.id, isim));
          return yanit(res, 200, { id: ana.id, ad: ana.ad, yeni: ana.yeni, adres: `https://drive.google.com/drive/folders/${ana.id}`, alt });
        }
        if ((req.method ?? "GET") !== "GET") return yanit(res, 405, { kod: "yontem_yok" });
        if (yol === `${KOK}/belge/kokler`) return yanit(res, 200, { kokler: await koklerAl() });
        if (yol === `${KOK}/belge/liste`) {
          const klasor = u.searchParams.get("klasor") ?? "";
          const kok = /^[A-Za-z0-9_-]{10,}$/.test(klasor) ? await kokuBul(klasor) : null;
          if (!kok) return yanit(res, 403, { kod: "izin_yok" });
          const b = (await koklerAl()).find((k) => k.id === klasor) ?? (await bilgiAl(klasor));
          // Google answers a long folder in pages: every page is read (a client root holds hundreds of folders)
          const ogeler = [];
          let sayfa = "";
          for (let n = 0; n < 10; n++) {
            const y = await driveIste(`${DRIVE}?q=${encodeURIComponent(`'${tirnak(klasor)}' in parents and trashed = false`)}&fields=${encodeURIComponent("nextPageToken,files(id,name,mimeType,size,modifiedTime)")}&orderBy=folder,name&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true${sayfa ? `&pageToken=${encodeURIComponent(sayfa)}` : ""}`);
            if (y.status !== 200) return yanit(res, 502, { kod: "baglanti_yok" });
            const g2 = await y.json();
            ogeler.push(...(g2.files ?? []).map(ogeYap));
            sayfa = g2.nextPageToken ?? "";
            if (!sayfa) break;
          }
          for (const o of ogeler) if (!ust.has(o.id)) ust.set(o.id, { ad: o.ad, mime: o.mime, ust: klasor, boyut: o.boyut, degisti: o.degisti });
          const ustu = klasor === kok.id ? null : ((await bilgiAl(klasor))?.ust ?? null);
          return yanit(res, 200, { klasor: { id: klasor, ad: b?.ad ?? "", ust: ustu, kok: { id: kok.id, ad: kok.ad, rol: kok.rol, buro: kok.buro, yazma: kok.yazma } }, ogeler });
        }
        if (yol === `${KOK}/belge/ara`) {
          const q = (u.searchParams.get("q") ?? "").trim();
          if (q.length < 2) return yanit(res, 200, { ogeler: [] });
          const y = await driveIste(`${DRIVE}?q=${encodeURIComponent(`name contains '${tirnak(q)}' and trashed = false and mimeType != '${KLASOR}'`)}&fields=${encodeURIComponent("files(id,name,mimeType,size,modifiedTime,parents)")}&pageSize=60&supportsAllDrives=true&includeItemsFromAllDrives=true`);
          if (y.status !== 200) return yanit(res, 502, { kod: "baglanti_yok" });
          // only what lies under a bound folder is shown: the rest of the account stays invisible
          const bakilan = await Promise.all(((await y.json()).files ?? []).map(async (f) => {
            const ebeveyn = Array.isArray(f.parents) ? (f.parents[0] ?? null) : null;
            ust.set(f.id, { ad: f.name ?? "", mime: f.mimeType ?? "", ust: ebeveyn, boyut: Number(f.size ?? 0), degisti: f.modifiedTime ?? "" });
            return ebeveyn && (await kokuBul(ebeveyn)) ? { ...ogeYap(f), klasor: ebeveyn, klasorAd: (await bilgiAl(ebeveyn))?.ad ?? "" } : null;
          }));
          return yanit(res, 200, { ogeler: bakilan.filter(Boolean).slice(0, 40) });
        }
        if (yol === `${KOK}/belge/metin`) {
          const id = u.searchParams.get("id") ?? "";
          if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) return yanit(res, 400, { kod: "izin_yok" });
          return yanit(res, 200, await metinOku(id));
        }
        return yanit(res, 404, { kod: "adres_yok" });
      } catch (e) {
        const kod = e && typeof e.kod === "string" ? e.kod : "baglanti_yok";
        return yanit(res, kod === "giris_yok" ? 401 : kod === "izin_yok" ? 403 : kod === "klasor_yok" ? 400 : kod === "okunamadi" || kod === "buyuk" ? 422 : 502, { kod });
      }
    }

    // ---- Calendar: only the calendars the office bound in TAKVİMLER; a write only where YAZMA says VAR ----
    // The tab store: the office records, in the database. Any signed-in member reads and writes; the connection file's
    // control tabs are guarded below. A removal is refused inside the store.
    if (yol.startsWith(`${KOK}/db/tablo/`)) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      const yontem = req.method ?? "GET";
      let govde = {};
      if (yontem === "POST") {
        try {
          govde = JSON.parse((await govdeOku(req)).toString("utf8") || "{}");
        } catch {
          return yanit(res, 400, { kod: "istek_bozuk" });
        }
      }
      const alt = yol.slice(`${KOK}/db/tablo/`.length);
      const istenen = yontem === "GET" ? u.searchParams.get("ortam") : govde?.ortam;
      // the relay serves the folder it is set up for and no other: a page left open across a move can not write the old one
      if (a.dbOrtam && istenen && istenen !== a.dbOrtam) return yanit(res, 409, { kod: "sayfa_eski" });
      // audit R-01: the connection file's control tabs are not for a member to write
      let takvimYazimi = null; // the ranges of an allowed calendar switch, for the log and the list
      const baglantiDenetle = async ({ tur, ortam, dosya, yazimlar, istekler, yonetici }) => {
        if (!a.baglanti || dosya !== a.baglanti) return { ok: true };
        if (tur === "duzenle") {
          const b = await tabloDepo.bilgi(ortam, dosya);
          return baglantiDuzenlemesiDenetle({ istekler, yonetici, sekmeler: b?.ok ? b.bilgi.sekmeler : null });
        }
        const karar = await baglantiYazimlariDenetle({
          yazimlar,
          yonetici,
          kisi,
          oku: async (aralik) => {
            const r = await tabloDepo.okuCok(ortam, dosya, [aralik]);
            if (!r?.ok) throw new Error("okunamadi");
            return r.degerler?.[0] ?? [];
          },
        });
        if (karar.takvim && !karar.ok) olay("takvim_baglama", kisi, { sonuc: "red" });
        if (karar.takvim && karar.ok) takvimYazimi = yazimlar.map((y) => y.aralik).join(" ");
        return karar;
      };
      if (YEDEK_ISLERI.has(alt)) return yedekIstegi(res, { alt, yontem, kisi, govde });
      // record numbers come only from the connection file this relay is set up for: the page cannot point the counter elsewhere
      if (alt === "numara" && (!a.baglanti || govde?.dosya !== a.baglanti)) return yanit(res, 400, { kod: "numara_istegi_gecersiz" });
      const s = await tabloIstegi(tabloDepo, { alt, yontem, kisi, yonetici: yoneticiMi(kisi), sorgu: u.searchParams, govde, baglantiDenetle, baglanti: a.baglanti ?? null });
      if (alt === "masraf-defteri-ac") olay("masraf_defteri_ac", kisi, { yil: Number.isInteger(govde?.yil) ? govde.yil : null, sonuc: s.durum === 200 ? (s.govde?.acildi ? "acildi" : "zaten_var") : (s.govde?.kod ?? s.durum) });
      if (takvimYazimi) {
        // whatever came of it: the next calendar request reads the list again instead of waiting out the five minutes
        takvimleriUnut();
        olay("takvim_baglama", kisi, { sonuc: s.durum === 200 ? "tamam" : (s.govde?.kod ?? s.durum), hucreler: takvimYazimi });
      }
      if (alt === "ofis" && s.durum === 200 && /\bgzip\b/.test(String(req.headers["accept-encoding"] ?? ""))) {
        res.writeHead(200, { "content-type": "application/json; charset=utf-8", "content-encoding": "gzip", "cache-control": "no-store" });
        return void res.end(gzipSync(JSON.stringify(s.govde)));
      }
      return yanit(res, s.durum, s.govde);
    }

    if (yol === `${KOK}/takvim` || yol.startsWith(`${KOK}/takvim/`)) {
      if (!kisi) return yanit(res, 401, { kod: "giris_yok" });
      const takvimler = await takvimlerAl();
      // the list itself, for the page: which calendars exist, for which büro and role, writable or not
      if (yol === `${KOK}/takvim`) return yanit(res, 200, { takvimler });
      const m = /^\/takvim\/v3\/calendars\/([^/]+)\/events(?:\/([A-Za-z0-9_-]{1,1024}))?$/.exec(yol.slice(KOK.length));
      if (!m) return yanit(res, 404, { kod: "adres_yok" });
      let takvimId;
      try {
        takvimId = decodeURIComponent(m[1]);
      } catch {
        return yanit(res, 404, { kod: "adres_yok" });
      }
      const tk = takvimler.find((x) => x.id === takvimId);
      if (!tk) return yanit(res, 403, { kod: "takvim_izinli_degil" });
      const yontem = (req.method ?? "GET").toUpperCase();
      const olay = m[2] ?? null;
      const yazar = yontem !== "GET";
      if (!["GET", "POST", "PATCH", "DELETE"].includes(yontem) || (yontem === "POST") !== (yazar && !olay)) return yanit(res, 405, { kod: "yontem_yok" });
      if (yazar && !tk.yazma) return yanit(res, 403, { kod: "salt_okunur" });
      if (yazar) {
        const red = await bakimRedi(res);
        if (red !== null) return red;
      }
      const t = await erisimAl();
      if (!t) return yanit(res, 401, { kod: "giris_yok" });
      const ham = yazar && yontem !== "DELETE" ? await govdeOku(req) : null;
      // audit R-09: invitations are never sent from the office account, and only the fields and query keys the page uses pass
      const izinliKisiler = new Set([...((await ekipOku()) ?? []), ...takvimler.map((x) => kucuk(x.id)), ...(a.yoneticiler ?? []).map(kucuk)]);
      const hazir = takvimIstegiHazirla({ yontem, sorgu: u.searchParams, govde: yontem === "DELETE" ? Buffer.from(JSON.stringify({ status: "cancelled" })) : ham, izinliEpostalar: izinliKisiler, ofisAlanlari: (process.env.KCD_OFIS_ALANLARI ?? "").split(",") });
      if (!hazir.ok) return yanit(res, hazir.durum, { kod: hazir.kod });
      // removing an entry is sent as "cancelled": Google keeps a cancelled entry in the calendar's bin, so it can be brought back
      const gonder = { method: yontem === "DELETE" ? "PATCH" : yontem, ...(hazir.govde ? { body: hazir.govde } : {}) };
      const hedefT = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(takvimId)}/events${olay ? `/${olay}` : ""}${hazir.sorgu}`;
      const y = await getir(hedefT, { ...gonder, headers: { authorization: `Bearer ${t}`, ...(gonder.body ? { "content-type": "application/json" } : {}) } });
      const b = Buffer.from(await y.arrayBuffer());
      res.writeHead(y.status, { "content-type": y.headers.get("content-type") ?? "application/json", "cache-control": "no-store" });
      return void res.end(b);
    }

    return yanit(res, 404, { kod: "adres_yok" });
  }

  const sunucu = createServer((req, res) => {
    // audit R-08: the security headers are on before anything is decided, so every answer carries them (an error, a redirect,
    // a download, a stream); a route may still write its own `cache-control` or, for the page, its own policy
    for (const [ad, deger] of Object.entries(GUVENLIK_BASLIKLARI)) res.setHeader(ad, deger);
    isle(req, res).catch((e) => {
      if (res.headersSent) res.end();
      else if (e?.kod === "anahtar_kasasi") yanit(res, 503, { kod: "anahtar_kasasi" });
      else yanit(res, 502, { kod: "baglanti_yok" });
    });
  });
  return { sunucu, kendi, yonlendirme };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!adresDenetle(process.env.KCD_ADRES).ok) {
    console.error("KCD_ADRES https:// ile başlamalı (oturum çerezi yalnız https'te güvenlidir). Hizmet açılmadı.");
    process.exit(1);
  }
  const { sunucu, kendi, yonlendirme } = aktariciKur();
  // on a host (an address is given) every interface is listened on; on a developer's computer only this machine
  sunucu.listen(PORT, process.env.KCD_ADRES ? "0.0.0.0" : "localhost", () => {
    console.log(`KCD aktarıcı: ${kendi}\nGoogle girişi: ${kendi}${KOK}/giris\nYönlendirme adresi (Google'a kayıtlı olmalı): ${yonlendirme}`);
  });
}
