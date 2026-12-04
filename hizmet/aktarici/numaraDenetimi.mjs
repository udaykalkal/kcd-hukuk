// Publish 1.1, second wall: the page hides phone and T.C. identity numbers before a question leaves it (src/gizlilik).
// The relay refuses a question in which one is still open. The patterns are the page's, made a little laxer so a question
// the page passed is never refused: nothing inside a word or an id, and no number joined across two lines.
const ARA = "[ \\t\\u00a0.\\-–/]*";
const KUYRUK = `\\(?[2-5]\\d{2}\\)?${ARA}\\d{3}${ARA}\\d{2}${ARA}\\d{2}(?![\\p{L}\\d_])(?![.,]\\d)`;
// With a prefix (0, +90, 0090, 90) the phone must not be followed by five or more further digits (each with one optional space, "-", "–" or "/"
// in front): that is a longer number such as a 16-digit company registry number, and the page leaves it alone too (TELEFON_ONEKLI in maske.ts).
const TELEFON_ONEKLI = new RegExp(`(?<![\\p{L}\\d_])(?<!\\d[.,])(?:\\+\\s?90|0090|90|\\(?0)${ARA}${KUYRUK}(?!(?:[\\s\\-–/]?\\d){5})`, "u");
const TELEFON_ONEKSIZ = new RegExp(`(?<![\\p{L}\\d_])(?<!\\d[.,])${KUYRUK}`, "u");
// unusual grouping and the "00 …" form of a foreign number (04.12.2026): exactly the page's patterns, so nothing the page passes is refused
const TELEFON_ARALIKLI = /(?<![\d.,/\-–])(?<!\d )(?:\+\s?90|0090|\(?0)[ \-–()]{0,2}[2-5](?:[ \-–()]{0,2}\d){9}(?!\d)(?![.,]\d)(?!(?:[\s\-–/]?\d){5})/u;
const TELEFON_CEP_ARALIKLI = /(?<![\p{L}\d.,/\-–])(?<!\d )5[ \-–]?[0345](?:[ \-–]?\d){8}(?![ \-–]?\d)(?![.,]\d)/u;
const TELEFON_SIFIRSIFIR = /(?<![\p{L}\d.,/\-–])(?<!\d )00[ \-]?(?!90)[1-9](?:[ \-()]{0,2}\d){7,12}(?!\d)(?![.,]\d)/u;
const TELEFON = { test: (t) => [TELEFON_ONEKLI, TELEFON_ONEKSIZ, TELEFON_ARALIKLI, TELEFON_CEP_ARALIKLI, TELEFON_SIFIRSIFIR].some((k) => k.test(t)) };
const TCKN = /(?<![\p{L}\d_])(?<!\d[.,])[1-9](?:[ \t .\-–]?\d){10}(?![\p{L}\d_])(?![.,]\d)/gu;

function tcknGecerli(s) {
  const d = [...s].map(Number);
  const tek = (d[0] + d[2] + d[4] + d[6] + d[8]) * 7;
  const cift = d[1] + d[3] + d[5] + d[7];
  return (((tek - cift) % 10) + 10) % 10 === d[9] && d.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === d[10];
}

// publish 2.2: a phone with a foreign country code, a bare tax number with a right check digit, an IBAN of any country
const TELEFON_YABANCI = /(?<![\p{L}\d_])\+(?!\s?90)[1-9]\d{0,2}(?:[\s\-()]*\d){6,12}(?!\d)(?![.,]\d)/u;
const VKN = /(?<![\p{L}\d_])(?<!\d[.,/])\d{10}(?![\p{L}\d_])(?![.,/]\d)/gu;
const IBAN_TR = /(?<![\p{L}\d])TR\s?\d{2}(?:[\s.-]?\d{4}){5}[\s.-]?\d{2}(?!\d)/iu;
const IBAN_DIGER = /(?<![\p{L}\d])[A-Z]{2}\d{2}[ ]?[A-Z0-9]{4}[ A-Z0-9]{7,38}/gu;

function vknGecerli(s) {
  const d = [...s].map(Number);
  let toplam = 0;
  for (let i = 0; i < 9; i++) {
    const x = (d[i] + (9 - i)) % 10;
    let p = (x * 2 ** (9 - i)) % 9;
    if (x !== 0 && p === 0) p = 9;
    toplam += p;
  }
  return (10 - (toplam % 10)) % 10 === d[9];
}

function ibanGecerli(s) {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false;
  let kalan = 0;
  for (const c of s.slice(4) + s.slice(0, 4)) kalan = Number(String(kalan) + (/\d/.test(c) ? c : String(c.charCodeAt(0) - 55))) % 97;
  return kalan === 1;
}

// the same reading as the page's ibanBasi (src/gizlilik/maske.ts): the longest real IBAN at the start of the candidate
function ibanVarMi(aday) {
  const m = /^[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,3})?/.exec(aday);
  if (!m) return false;
  let parca = m[0];
  while (parca.length >= 15) {
    if (ibanGecerli(parca.replace(/ /g, ""))) return true;
    parca = parca.slice(0, Math.max(parca.lastIndexOf(" "), parca.length - 4));
  }
  return false;
}

// R-22: an e-mail address and a payment card number, read as the page's mask reads them (src/gizlilik/maske.ts EPOSTA, KART)
const EPOSTA = /(?<![\p{L}\p{M}\p{N}._%+-])[\p{L}\p{M}\p{N}._%+-]+@[\p{L}\p{M}\p{N}-]+(?:\.[\p{L}\p{M}\p{N}-]+)*\.\p{L}{2,}/u;
const KART = /(?<![\d])\d(?:[ -]?\d){12,18}(?![\d])/g;
const TELEFON_VE_GRUP = /^0[\s-]?[2-5]\d{2}[\s-]\d{3}[\s-]\d{2}[\s-]\d{2}[\s-]\d{5}$/;

function luhnGecerli(s) {
  let toplam = 0;
  let cift = false;
  for (let i = s.length - 1; i >= 0; i--) {
    let n = Number(s[i]);
    if (cift) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    toplam += n;
    cift = !cift;
  }
  return toplam % 10 === 0;
}

/** "iban", "tckn", "telefon", "vkn", "eposta" or "kart" when one is still readable in the text, else null. */
export function acikNumara(metin) {
  const t = String(metin);
  if (IBAN_TR.test(t)) return "iban";
  for (const m of t.matchAll(IBAN_DIGER)) if (ibanVarMi(m[0])) return "iban";
  for (const m of t.matchAll(TCKN)) if (tcknGecerli(m[0].replace(/\D/g, ""))) return "tckn";
  if (TELEFON.test(t) || TELEFON_YABANCI.test(t)) return "telefon";
  for (const m of t.matchAll(VKN)) if (vknGecerli(m[0])) return "vkn";
  if (EPOSTA.test(t)) return "eposta";
  for (const m of t.matchAll(KART)) if (!TELEFON_VE_GRUP.test(m[0]) && luhnGecerli(m[0].replace(/\D/g, ""))) return "kart";
  return null;
}
