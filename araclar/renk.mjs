// Fails when a hex colour appears in any CSS or TSX file outside src/ui/gorunum/tokens.css (U11: every colour is a token).
// Run: node araclar/renk.mjs. Test files are skipped.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const KOK = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const IZINLI = "src/ui/gorunum/tokens.css";
const HEX = /#[0-9A-Fa-f]{8}\b|#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3,4}\b/g;

function yorumsuz(metin) {
  return metin.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
}

/** @param {{yol: string, metin: string}[]} dosyalar @returns {string[]} */
export function renkDenetle(dosyalar) {
  const hatalar = [];
  for (const { yol, metin } of dosyalar) {
    if (yol === IZINLI || !/\.(css|tsx)$/.test(yol) || /\.test\.tsx$/.test(yol)) continue;
    yorumsuz(metin).split("\n").forEach((satir, i) => {
      // a colour is a hex literal, not an anchor or an HTML entity: `#` followed by hex digits and no word character after
      for (const m of satir.matchAll(HEX)) {
        const once = satir[(m.index ?? 0) - 1] ?? "";
        if (/[\w&]/.test(once)) continue;
        hatalar.push(`${yol}:${i + 1}: ${m[0]} (renk tokens.css içinde olmalı)`);
      }
    });
  }
  return hatalar;
}

function topla(dir, cikti) {
  for (const ad of readdirSync(dir)) {
    const yol = join(dir, ad);
    if (statSync(yol).isDirectory()) topla(yol, cikti);
    else cikti.push({ yol: relative(KOK, yol).split(sep).join("/"), metin: readFileSync(yol, "utf8") });
  }
  return cikti;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const hatalar = renkDenetle(topla(join(KOK, "src"), []));
  for (const h of hatalar) console.error(h);
  if (hatalar.length) process.exit(1);
  console.log("renk: tokens.css dışında hex renk yok");
}
