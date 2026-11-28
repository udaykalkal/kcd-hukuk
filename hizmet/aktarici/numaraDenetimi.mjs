// Publish 1.1, second wall: the page hides phone and T.C. identity numbers before a question leaves it (src/gizlilik).
// The relay refuses a question in which one is still open. The patterns are the page's, made a little laxer so a question
// the page passed is never refused: nothing inside a word or an id, and no number joined across two lines.
const ARA = "[ \\t\\u00a0.\\-–/]*";
const KUYRUK = `\\(?[2-5]\\d{2}\\)?${ARA}\\d{3}${ARA}\\d{2}${ARA}\\d{2}(?![\\p{L}\\d_])(?![.,]\\d)`;
const TELEFON = new RegExp(`(?<![\\p{L}\\d_])(?<!\\d[.,])(?:(?:\\+\\s?90|0090|90|\\(?0)${ARA})?${KUYRUK}`, "u");
const TCKN = /(?<![\p{L}\d_])(?<!\d[.,])[1-9](?:[ \t .\-–]?\d){10}(?![\p{L}\d_])(?![.,]\d)/gu;

function tcknGecerli(s) {
  const d = [...s].map(Number);
  const tek = (d[0] + d[2] + d[4] + d[6] + d[8]) * 7;
  const cift = d[1] + d[3] + d[5] + d[7];
  return (((tek - cift) % 10) + 10) % 10 === d[9] && d.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === d[10];
}

/** "tckn" or "telefon" when one is still readable in the text, else null. */
export function acikNumara(metin) {
  for (const m of String(metin).matchAll(TCKN)) if (tcknGecerli(m[0].replace(/\D/g, ""))) return "tckn";
  return TELEFON.test(String(metin)) ? "telefon" : null;
}
