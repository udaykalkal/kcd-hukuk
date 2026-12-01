// Enforces the module rules of docs/MIMARI.md §2. Run: node araclar/katman.mjs
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const SIRA = ["cekirdek", "sema", "google", "gizlilik", "veri", "alan", "oturum", "servis", "ui"];

/** module → modules it may import (its own module is always allowed) */
const IZIN = {
  cekirdek: [],
  sema: ["cekirdek"],
  google: ["cekirdek"],
  gizlilik: ["cekirdek", "sema"],
  veri: ["cekirdek", "sema", "google"],
  alan: ["cekirdek", "sema"],
  oturum: ["cekirdek", "sema", "google", "gizlilik", "veri", "alan"],
  servis: ["cekirdek", "sema", "google", "gizlilik", "veri", "alan", "oturum"],
  ui: ["cekirdek", "oturum", "servis"],
};

/** imports allowed only as `import type` */
const YALNIZ_TIP = { alan: ["veri"], ui: ["alan"] };

const REACT_PAKETLERI = /^(react|react-dom|zustand)(\/|$)/;
const PENCERE_YAZMA = /\b(window|globalThis)\s*(\.\s*[\w$]+|\[[^\]]+\])\s*=(?!=)/;
const BAGLAYICI_ADI =
  /\b(callTool|get_values|update_values|get_spreadsheet|update_spreadsheet|batch_update|list_events|create_event|update_event|delete_event|create_draft|send_email|send_message|list_files|create_file|copy_file|trash_file)\b|claude\s*\.\s*use\s*\(/;
const BASLIK = /(["'`])([A-ZÇĞİÖŞÜ][A-ZÇĞİÖŞÜ0-9 ./'-]*[A-ZÇĞİÖŞÜ])\1/g;
const BASLIK_ISTISNA = "katman: baslik-degil";
const SATIR_UYARI = 400;

function yorumsuz(metin) {
  return metin.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

function modulu(yol) {
  const parca = yol.split("/");
  return parca[0] === "src" && SIRA.includes(parca[1]) ? parca[1] : null;
}

function iceAktarmalar(metin) {
  const sonuc = [];
  const desen = /(^|\n)\s*(import|export)\s+(type\s+)?[^"'`;]*?\bfrom\s+["']([^"']+)["']|(^|\n)\s*import\s+["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;
  for (const m of metin.matchAll(desen)) {
    const hedef = m[4] ?? m[6] ?? m[7];
    const satir = metin.slice(0, m.index).split("\n").length + (m[1] === "\n" || m[5] === "\n" ? 1 : 0);
    sonuc.push({ hedef, tip: Boolean(m[3]), satir });
  }
  return sonuc;
}

/** @param {{ yol: string, metin: string }[]} dosyalar  paths relative to the repository root, with "/" */
export function denetle(dosyalar) {
  const hatalar = [];
  const uyarilar = [];
  for (const { yol, metin } of dosyalar) {
    const kaynak = modulu(yol);
    if (!kaynak) continue;
    const test = /\.test\.tsx?$/.test(yol);
    const temiz = yorumsuz(metin);
    const satirlar = temiz.split("\n");

    for (const { hedef, tip, satir } of iceAktarmalar(temiz)) {
      if (REACT_PAKETLERI.test(hedef) && kaynak !== "ui") {
        hatalar.push(`${yol}:${satir} React yalnız ui/ içinde kullanılır (${hedef})`);
        continue;
      }
      if (!hedef.startsWith(".")) continue;
      const hedefYol = join(dirname(yol), hedef).split(sep).join("/");
      const hedefModul = modulu(hedefYol);
      if (!hedefModul) {
        hatalar.push(`${yol}:${satir} src/ dışına ya da bilinmeyen bir klasöre içe aktarma (${hedef})`);
        continue;
      }
      if (hedefModul === kaynak) continue;
      if (IZIN[kaynak].includes(hedefModul)) continue;
      if (kaynak === "ui" && hedefModul === "alan" && /^src\/alan\/[^/]+\/sorgu/.test(hedefYol)) continue;
      if (tip && (YALNIZ_TIP[kaynak] ?? []).includes(hedefModul)) continue;
      hatalar.push(`${yol}:${satir} ${kaynak}/ → ${hedefModul}/ içe aktarması yasak (docs/MIMARI.md §2)`);
    }

    satirlar.forEach((s, i) => {
      if (PENCERE_YAZMA.test(s)) hatalar.push(`${yol}:${i + 1} window / globalThis üzerine yazılmaz`);
      // the result contract (R 8-B): the status word of a command answer is read in one place, src/oturum/kayitSonucu.ts
      if (kaynak === "ui" && !test && /\byanit\??\.durum\b/.test(s)) hatalar.push(`${yol}:${i + 1} yanit.durum yalnız src/oturum/kayitSonucu.ts içinde okunur (kayitSonucu kullanın)`);
      if (kaynak !== "google" && BAGLAYICI_ADI.test(s))
        hatalar.push(`${yol}:${i + 1} bağlayıcı aracı adı yalnız google/ içinde geçer`);
      if (/\btemizYap\b/.test(s) && !yol.endsWith("src/cekirdek/temiz.ts") && !yol.startsWith("src/gizlilik/") && !test)
        hatalar.push(`${yol}:${i + 1} Temiz damgasını yalnız gizlilik/ basar`);
      if (kaynak !== "sema" && !test && !metin.split("\n")[i]?.includes(BASLIK_ISTISNA)) {
        for (const m of s.matchAll(BASLIK)) {
          const harf = m[2].replace(/[^A-ZÇĞİÖŞÜ]/g, "").length;
          if (harf >= 4) hatalar.push(`${yol}:${i + 1} sütun başlığı yalnız sema/ içinde yazılır (${m[0]})`);
        }
      }
    });

    if (metin.split("\n").length > SATIR_UYARI) uyarilar.push(`${yol} ${SATIR_UYARI} satırı aşıyor`);
  }
  return { hatalar, uyarilar };
}

function dosyalariTopla(kok, klasor) {
  const sonuc = [];
  for (const ad of readdirSync(klasor)) {
    const tam = join(klasor, ad);
    if (statSync(tam).isDirectory()) sonuc.push(...dosyalariTopla(kok, tam));
    else if (/\.(ts|tsx)$/.test(ad)) sonuc.push({ yol: relative(kok, tam).split(sep).join("/"), metin: readFileSync(tam, "utf8") });
  }
  return sonuc;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const kok = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const { hatalar, uyarilar } = denetle(dosyalariTopla(kok, join(kok, "src")));
  for (const u of uyarilar) console.warn(`uyarı: ${u}`);
  for (const h of hatalar) console.error(h);
  if (hatalar.length) {
    console.error(`\nkatman: ${hatalar.length} hata`);
    process.exit(1);
  }
  console.log("katman: temiz");
}
