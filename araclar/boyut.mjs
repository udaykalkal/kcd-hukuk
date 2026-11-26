// Checks the published page (docs/MIMARI.md §11). Run after `vite build`.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const SINIR = 3_670_016;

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
  return { bayt, hatalar };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const yol = join(dirname(fileURLToPath(import.meta.url)), "..", "dist", "index.html");
  const { bayt, hatalar } = sayfaDenetle(readFileSync(yol, "utf8"));
  for (const h of hatalar) console.error(h);
  if (hatalar.length) process.exit(1);
  console.log(`boyut: ${bayt} / ${SINIR} bayt`);
}
