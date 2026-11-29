// Checks the published page (docs/MIMARI.md §11). Run after `vite build`.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const SINIR = 3_670_016;

// Hosts the published page may name anywhere in its script (audit L-08): the office's own Google surfaces, the official
// sites as link text, XML namespaces and the error-message link of React. Anything else fails the build.
const IZINLI_SUNUCU = [
  /^(?:[a-z0-9-]+\.)?google\.com$/,
  /^(?:[a-z0-9-]+\.)?googleapis\.com$/,
  /^(?:www\.)?w3\.org$/,
  /^schemas\.openxmlformats\.org$/,
  /^react\.dev$/,
  /^rayp\.adalet\.gov\.tr$/, // Official expert tariff cited in calculation reports.
  /^(?:[a-z0-9-]+\.)?(?:resmigazete|anayasa|mevzuat|yargitay|danistay)\.gov\.tr$/,
  /^(?:127\.0\.0\.1|localhost)$/,
];
// Words and calls that must not exist in the published page: the account sheet and its picker (M-07), the address switch
// of the data source (L-09), Gmail send power, any way to talk to a host that is not the page's own, Drive delete or trash.
const YASAK_KELIME = /ŞİFRE|profilGiris|ANAHTARLAR|KCD HESAPLAR|HESAPLAR`|[?&]kaynak=|get\(\s*["'`]kaynak["'`]\s*\)/g;
const AG_CAGRISI = /\b(?:sendBeacon|WebSocket|EventSource|XMLHttpRequest|importScripts)\b/g;
const GMAIL = /gmail\.(?:compose|send|googleapis)|\/messages\/send|drafts\/send|messages\.send/g;
const SILME = [/emptyTrash/, /trashed\s*[:=]\s*(?:!0|true)\b/, /files\/[^"'`\s]*\?[^"'`\s]*delete/i, /\/trash\b/];

// The shipped program reads only its database: nothing that talks to Google Sheets, and not the word on screen.
const TABLO_SERVISI = /spreadsheets|values:batchGet|\bSheets\b/g;

/** Every host named by an absolute address in the script. Protocol-relative addresses count only right after a quote. */
function sunucular(sayfa) {
  const bulunan = new Set();
  for (const m of sayfa.matchAll(/(?:\b(?:https?|wss?):\/\/|["'`(=]\/\/(?=[a-z0-9-]+\.[a-z]))([a-z0-9][a-z0-9.-]*)/gi)) bulunan.add(m[1].toLowerCase().replace(/\.$/, ""));
  return [...bulunan];
}

/** @param {string} sayfa the built index.html */
export function sayfaDenetle(sayfa) {
  const hatalar = [];
  const bayt = Buffer.byteLength(sayfa, "utf8");
  if (bayt > SINIR) hatalar.push(`sayfa ${bayt} bayt, sınır ${SINIR}`);
  const dis = sayfa.match(/(?:\b(?:src|href)\s*=\s*["']|url\(\s*["']?|@import\s+["'])(?:https?:)?\/\/[^"')\s]+/gi);
  if (dis) hatalar.push(`dış adres: ${[...new Set(dis)].slice(0, 5).join(", ")}`);
  const sahte = sayfa.match(/__mock|mockKontrol|createMock|sahte[A-ZÇĞİÖŞÜ]\w*/g);
  if (sahte) hatalar.push(`sahte veri adı yayın sayfasında: ${[...new Set(sahte)].slice(0, 5).join(", ")}`);
  const gonder = sayfa.match(/\b(send_email|send_message|send_draft)\b/g);
  if (gonder) hatalar.push(`Gmail gönderme aracı: ${[...new Set(gonder)].join(", ")}`);
  const kurgu = sayfa.match(/example\.test|Kurgu Ltd|baglantiDosyasiId000001|\bsahteOfis|\bsahteKaynak|\bsahteOturum/g);
  if (kurgu) hatalar.push(`sahte ofis yayın sayfasında: ${[...new Set(kurgu)].slice(0, 5).join(", ")}`);
  if (sayfa.includes("/okuma.json")) hatalar.push("geliştirme okuması yayın sayfasında: /okuma.json");
  // The page never loads anything from the official sites itself (the relay fetches the daily list). Since 26.11 the Hukuki gündem
  // rows are links the lawyer opens in a new tab, so the addresses may appear as link text; a direct fetch from the page may not.
  if (/(?:fetch|sendBeacon)\(\s*["'`]https?:\/\/[^"'`]*(?:resmigazete|anayasa|mevzuat|yargitay|danistay)\.gov\.tr/i.test(sayfa)) hatalar.push("sayfa resmî siteyi kendisi çağırıyor");
  const yabanci = sunucular(sayfa).filter((h) => !IZINLI_SUNUCU.some((r) => r.test(h)));
  if (yabanci.length) hatalar.push(`izin listesinde olmayan adres: ${yabanci.slice(0, 8).join(", ")}`);
  const ag = sayfa.match(AG_CAGRISI);
  if (ag) hatalar.push(`izinsiz ağ çağrısı: ${[...new Set(ag)].join(", ")}`);
  const posta = sayfa.match(GMAIL);
  if (posta) hatalar.push(`Gmail gönderme yetkisi: ${[...new Set(posta)].join(", ")}`);
  const silme = SILME.filter((r) => r.test(sayfa)).map(String);
  // a DELETE request is allowed only against the page's own key vault, never next to a Drive address
  for (const m of sayfa.matchAll(/method\s*:\s*["'`]delete["'`]/gi)) {
    const cevre = sayfa.slice(Math.max(0, m.index - 220), m.index + 120);
    if (/files\/|googleapis|drive\.google/i.test(cevre)) silme.push("method:DELETE");
  }
  if (silme.length) hatalar.push(`Drive silme ya da çöp çağrısı: ${[...new Set(silme)].join(", ")}`);
  const yasak = sayfa.match(YASAK_KELIME);
  if (yasak) hatalar.push(`yayın sayfasında yasak ifade (test sürümüne ait): ${[...new Set(yasak)].join(", ")}`);
  const tablo = sayfa.match(TABLO_SERVISI);
  if (tablo) hatalar.push(`eski tablo servisi yayın sayfasında: ${[...new Set(tablo)].join(", ")}`);
  return { bayt, hatalar };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const yol = join(dirname(fileURLToPath(import.meta.url)), "..", "dist", "index.html");
  const { bayt, hatalar } = sayfaDenetle(readFileSync(yol, "utf8"));
  for (const h of hatalar) console.error(h);
  if (hatalar.length) process.exit(1);
  console.log(`boyut: ${bayt} / ${SINIR} bayt`);
}
