// The style check (19-DS-10, 19-DS-11). Fails when a style sheet of the page
//   - gives a control (button, field, segment, tab, menu item) a height or min-height that is not one of the three tokens
//     (--h-sm 28, --h-btn / --h-ctl / --h-field 32, --h-touch 44),
//   - writes a raw border-radius (radius comes from --r-*),
//   - writes a raw font-size (type size comes from --fs-*).
// Colours: araclar/renk.mjs already fails on a hex colour outside tokens.css.
// The sheets of the screens still carry today's exceptions, counted per file in ISTISNA; a file may have that many and not one
// more. The lane that cleans a screen's style sheet lowers its number (an exception that is gone is printed as a reminder).
// Run: node araclar/stilKontrol.mjs
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const KOK = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const KLASOR = "src/ui/gorunum";

/** Today's exceptions, per style sheet and kind (yukseklik = height, yaricap = radius, yazi = type size). Lower, never raise. */
export const ISTISNA = {
  "src/ui/gorunum/asistan.css": { yaricap: 4, yazi: 1, yukseklik: 3 },
  "src/ui/gorunum/ayarlar.css": { yaricap: 2 },
  "src/ui/gorunum/belge-asistan.css": { yazi: 1 },
  "src/ui/gorunum/belge.css": { yaricap: 5, yazi: 2, yukseklik: 1 },
  "src/ui/gorunum/dosya.css": { yazi: 1, yukseklik: 1 },
  "src/ui/gorunum/dosya.ekran.css": { yukseklik: 1 },
  "src/ui/gorunum/dosyalar.css": { yaricap: 1 },
  "src/ui/gorunum/dosyalar.ekran.css": { yukseklik: 1 },
  "src/ui/gorunum/hesapYazdir.css": { yazi: 17 },
  "src/ui/gorunum/hukuk.ekran.css": { yukseklik: 1 },
  "src/ui/gorunum/mali.css": { yaricap: 5 },
  "src/ui/gorunum/muvekkil.css": { yazi: 1 },
  "src/ui/gorunum/takvim.css": { yaricap: 2 },
  "src/ui/gorunum/uyap.css": { yaricap: 1 },
};

const YUKSEKLIK_IZINLI = /^(var\(--h-(sm|ctl|btn|field|touch)\)|auto|0|100%|inherit|unset|initial|fit-content|max-content|min-content|none|1px)$/;
const YARICAP_IZINLI = /^(var\(--r-[a-z]+\)|calc\(var\(--r-[a-z]+\) [-+] [0-9.]+px\)|0|50%|inherit|none|unset)( (var\(--r-[a-z]+\)|calc\(var\(--r-[a-z]+\) [-+] [0-9.]+px\)|0|50%))*$/;
const CONTROL = /(^|[^\w-])(button|input|select)\b|\.(btn|input|select|seg|tab|tabs|segment|segment-dugme|mi)(?![\w-])/;
// not a control's own height: an icon, a pseudo-element, a switch or tick box, a text area (several lines), a row
const KONTROL_DEGIL = /::|:(before|after)\b|\.ic\b|\[role=["']?switch|\[type=["']?(checkbox|radio)|textarea|\.textarea|\.kbd/;

function yorumsuz(metin) {
  return metin.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
}

/** Splits at commas that are not inside brackets. */
function virgulBol(s) {
  const out = [];
  let derin = 0;
  let bas = 0;
  for (let i = 0; i < s.length; i++) {
    if ("([".includes(s[i])) derin++;
    else if (")]".includes(s[i])) derin--;
    else if (s[i] === "," && derin === 0) {
      out.push(s.slice(bas, i));
      bas = i + 1;
    }
  }
  out.push(s.slice(bas));
  return out.map((x) => x.trim()).filter(Boolean);
}

/** The last compound selector: what the rule's declarations land on. */
function sonParca(secici) {
  let derin = 0;
  let son = 0;
  for (let i = 0; i < secici.length; i++) {
    const c = secici[i];
    if ("([".includes(c)) derin++;
    else if (")]".includes(c)) derin--;
    else if (derin === 0 && (c === " " || c === ">" || c === "+" || c === "~")) son = i + 1;
  }
  return secici.slice(son).trim();
}

function kontrolSecicisi(secici) {
  return virgulBol(secici).some((p) => {
    const son = sonParca(p);
    return son !== "" && CONTROL.test(son) && !KONTROL_DEGIL.test(son);
  });
}

/** Every finding: { yol, satir, tur, secici, bildirim }. */
function bul(dosyalar) {
  const bulgular = [];
  for (const { yol, metin } of dosyalar) {
    if (!/\.css$/.test(yol)) continue;
    const t = yorumsuz(metin);
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m;
    while ((m = re.exec(t))) {
      const secici = m[1].trim().replace(/\s+/g, " ");
      if (secici.startsWith("@")) continue;
      const satir = t.slice(0, m.index + m[1].length).split("\n").length;
      for (const d of m[2].matchAll(/(?:^|;)\s*([a-z-]+)\s*:\s*([^;]+)/g)) {
        const ad = d[1];
        const deger = d[2].trim().replace(/\s*!important$/, "");
        if ((ad === "height" || ad === "min-height") && kontrolSecicisi(secici) && !YUKSEKLIK_IZINLI.test(deger)) {
          bulgular.push({ yol, satir, tur: "yukseklik", bildirim: `${secici} { ${ad}: ${deger} } (denetim yüksekliği 28 / 32 / 44 jetonlarından biri olmalı)` });
        } else if (/^border(-[a-z]+)*-radius$/.test(ad) && !YARICAP_IZINLI.test(deger)) {
          bulgular.push({ yol, satir, tur: "yaricap", bildirim: `${secici} { ${ad}: ${deger} } (köşe yarıçapı --r-* jetonundan gelmeli)` });
        } else if (ad === "font-size" && !/var\(--fs-/.test(deger) && !/^(inherit|100%|1em|1rem|unset)$/.test(deger)) {
          bulgular.push({ yol, satir, tur: "yazi", bildirim: `${secici} { ${ad}: ${deger} } (yazı boyutu --fs-* jetonundan gelmeli)` });
        }
      }
    }
  }
  return bulgular;
}

/** Counts per file and kind, for writing the list of exceptions. */
export function stilSay(dosyalar) {
  const say = {};
  for (const b of bul(dosyalar)) {
    say[b.yol] ??= {};
    say[b.yol][b.tur] = (say[b.yol][b.tur] ?? 0) + 1;
  }
  return say;
}

/** @param {{yol: string, metin: string}[]} dosyalar @param {Record<string, Record<string, number>>} istisna @returns {string[]} */
export function stilDenetle(dosyalar, istisna = ISTISNA) {
  const hatalar = [];
  const sayac = {};
  for (const b of bul(dosyalar)) {
    sayac[b.yol] ??= {};
    sayac[b.yol][b.tur] = (sayac[b.yol][b.tur] ?? 0) + 1;
    if (sayac[b.yol][b.tur] > (istisna[b.yol]?.[b.tur] ?? 0)) hatalar.push(`${b.yol}:${b.satir}: ${b.bildirim}`);
  }
  return hatalar;
}

function stilDosyalari() {
  const dir = join(KOK, KLASOR);
  const liste = readdirSync(dir).filter((a) => a.endsWith(".css")).map((a) => join(dir, a));
  liste.push(join(KOK, "src/ui/stil.css"));
  return liste.map((y) => ({ yol: relative(KOK, y).split(sep).join("/"), metin: readFileSync(y, "utf8") }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dosyalar = stilDosyalari();
  if (process.argv.includes("--say")) {
    console.log(JSON.stringify(stilSay(dosyalar), null, 2));
    process.exit(0);
  }
  const hatalar = stilDenetle(dosyalar);
  const sayim = stilSay(dosyalar);
  for (const [yol, k] of Object.entries(ISTISNA)) for (const [tur, n] of Object.entries(k)) if ((sayim[yol]?.[tur] ?? 0) < n) console.log(`not: ${yol} ${tur} istisnası ${n} idi, şimdi ${sayim[yol]?.[tur] ?? 0}; listeyi indirin`);
  if (hatalar.length) {
    console.error(hatalar.join("\n"));
    console.error(`stil: ${hatalar.length} sorun`);
    process.exit(1);
  }
  console.log("stil: denetim yükseklikleri, köşe yarıçapları ve yazı boyutları jetonlardan");
}
