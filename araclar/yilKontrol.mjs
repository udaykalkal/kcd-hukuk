// A year must not sit in the program's logic (R 8-E): no "masraf:2026", no "gib-tarife-2026", no period fixed in code.
// What changes with the calendar lives in dated table rows (docs/MIMARI.md); a calculator asks "the value on this date".
// Run: node araclar/yilKontrol.mjs     (also part of `npm run kontrol`)
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

/** A year of the program's working life: 2020–2039. Older numbers (the 2003 index base, law numbers such as 2004, 2000 ms) are not years of its period. */
const YIL = /(?<![\d.])20[2-3]\d(?!\d)/;
/** A year glued to a word, a role or a key (`masraf:2026`, `gib-tarife-2026`, `Y2026`, `ARIFE_2026`): never allowed in a file without its own marker. */
const ANAHTARLI = /[A-Za-zÇĞİÖŞÜçğıöşü_:]-?20[2-3]\d(?!\d)(?!-\d\d-\d\d)|(?<![\d.])20[2-3]\d(?!\d)(?!-\d\d)[_:][A-Za-zÇĞİÖŞÜ]/;
/** The shape of an example case number in a hint ("2025/123"): not a year of logic. */
const ESAS_ORNEGI = /(?<![\d.])20[2-3]\d\/\d/g;

/** One line may carry its own explanation: `// yil-izinli: <why this year is data and not logic>` (at least a few words). */
const ISARET = /yil-izinli:\s*\S+(\s+\S+){1,}/;

/**
 * Whole files that are year DATA, each with the reason. Kept short on purpose: a new entry needs a reason a reviewer accepts.
 * Everything else that must name a year carries a `yil-izinli:` marker on its own line.
 */
export const YIL_DOSYA_IZNI = {
  "src/cekirdek/sure/tatiller.ts": "the holiday table: one list per year is its content",
  "src/ui/ekranlar/ayarlar/surumNotlari.ts": "release notes are dated text",
  "src/alan/hesap/deneme.ts": "sample values of the try-out office, never used for a real calculation",
  "src/veri/yurutucu.yardim.ts": "a test helper (not a test file by name)",
};

/** Files where the year lines are the effective dates of law changes the rule itself is made of (history, not the current period). */
export const YIL_YASA_TARIHI = {
  "src/alan/hesap/ceza/infaz.ts": "effective dates of execution-law changes",
  "src/alan/hesap/ceza/erteleme.ts": "effective date of the CMK m.231 change",
  "src/alan/hesap/ceza/zamanasimi.ts": "dates of the Yargıtay decision quoted in the working",
  "src/alan/hesap/kira/kira.ts": "the temporary rent-increase period set by law",
  "src/alan/hesap/is/mesai.ts": "decision numbers quoted in the working",
  "src/cekirdek/sure/kurallar.ts": "the year a deadline rule changed (quoted in its legal basis)",
  "src/cekirdek/sure/takvim.ts": "a fixed Monday used only to find the weekday of a date",
};

/** The same line with every string of running prose (four or more words: a sentence, a hint, a message) taken out: a year inside a sentence is text for the lawyer, not logic. */
function duzYazisiz(satir) {
  return satir.replace(/(["'`])((?:\\.|(?!\1)[^\\])*)\1/g, (tam, _tirnak, icerik) => (icerik.split(/\s+/).filter((k) => /\p{L}{2,}/u.test(k)).length >= 4 ? '""' : tam));
}

export function yilDenetle(dosyalar) {
  const hatalar = [];
  for (const { yol, metin } of dosyalar) {
    if (!/\.(ts|tsx|mjs)$/.test(yol) || /\.test\.(ts|tsx|mjs)$/.test(yol) || /(^|\/)sahte[^/]*$/.test(yol) || /(^|\/)node_modules\//.test(yol)) continue;
    if (!(yol.startsWith("src/") || /^hizmet\/aktarici\/[^/]+\.mjs$/.test(yol))) continue;
    if (YIL_DOSYA_IZNI[yol]) continue;
    const ham = metin.split("\n");
    const temiz = metin.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[^:\\])\/\/.*$/gm, "$1").split("\n");
    temiz.forEach((satir, i) => {
      const s = duzYazisiz(satir).replace(ESAS_ORNEGI, "");
      if (!YIL.test(s)) return;
      if (ISARET.test(ham[i] ?? "")) return;
      const anahtarli = ANAHTARLI.test(s);
      // a year in a key or a role is never excused by the file; a plain date or year may be, for the law-history files
      if (!anahtarli && YIL_YASA_TARIHI[yol]) return;
      hatalar.push(`${yol}:${i + 1} ${anahtarli ? "anahtarda/adda yıl" : "kodda yıl"}: ${satir.trim().slice(0, 100)}`);
    });
  }
  return hatalar;
}

function topla(kok, klasor) {
  const sonuc = [];
  for (const ad of readdirSync(klasor)) {
    const tam = join(klasor, ad);
    if (statSync(tam).isDirectory()) {
      if (ad !== "node_modules") sonuc.push(...topla(kok, tam));
    } else if (/\.(ts|tsx|mjs)$/.test(ad)) sonuc.push({ yol: relative(kok, tam).split(sep).join("/"), metin: readFileSync(tam, "utf8") });
  }
  return sonuc;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const kok = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const hatalar = yilDenetle([...topla(kok, join(kok, "src")), ...topla(kok, join(kok, "hizmet", "aktarici")).filter((d) => /^hizmet\/aktarici\/[^/]+\.mjs$/.test(d.yol))]);
  for (const h of hatalar) console.error(h);
  if (hatalar.length) {
    console.error(`\nyilKontrol: ${hatalar.length} yıl kodda duruyor (tabloya taşıyın ya da satıra "yil-izinli: neden" yazın)`);
    process.exit(1);
  }
  console.log("yilKontrol: temiz");
}
