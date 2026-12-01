import { katla } from "../../cekirdek/katla";

/** Small pure helpers of the program's own checker (`belgeKontrolu`): folding, one canonical form for dates and amounts, quotes, the lawyer's checks. */

/** Turkish folding with blanks collapsed, for comparing two texts. */
export const katlaBosluk = (s: string): string => katla(s.normalize("NFC")).replace(/\s+/g, " ").trim();

const AYLAR: Record<string, string> = { ocak: "01", subat: "02", mart: "03", nisan: "04", mayis: "05", haziran: "06", temmuz: "07", agustos: "08", eylul: "09", ekim: "10", kasim: "11", aralik: "12" };

/** Dates as `YYYY-MM-DD` from Turkish (`03.12.2026`, `3/12/2026`, `3 Aralık 2026`) and ISO (`2026-12-03`) writings; `ham` is the words as written. */
export function kanonikTarihler(metin: string): { iso: string; ham: string }[] {
  const sonuc: { iso: string; ham: string }[] = [];
  for (const m of metin.matchAll(/(?<![\d-])(\d{4})-(\d{2})-(\d{2})(?!\d)/g)) sonuc.push({ iso: `${m[1]}-${m[2]}-${m[3]}`, ham: m[0] });
  for (const m of metin.matchAll(/(?<![\d./])(\d{1,2})[./](\d{1,2})[./](\d{4})(?!\d)/g)) {
    const g = (m[1] ?? "").padStart(2, "0");
    const a = (m[2] ?? "").padStart(2, "0");
    if (Number(a) >= 1 && Number(a) <= 12 && Number(g) >= 1 && Number(g) <= 31) sonuc.push({ iso: `${m[3]}-${a}-${g}`, ham: m[0] });
  }
  for (const m of katla(metin).matchAll(/(?<![\d])(\d{1,2})\s+(ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)\s+(\d{4})(?!\d)/g)) {
    const ay = AYLAR[m[2] ?? ""];
    if (ay) sonuc.push({ iso: `${m[3]}-${ay}-${(m[1] ?? "").padStart(2, "0")}`, ham: m[0] });
  }
  return sonuc;
}

const PARA = /(?<![\d.,])(\d{1,3}(?:[.   ]\d{3})+|\d+)(?:,(\d{1,2}))?\s*(?:TL|₺|Türk\s*Lirası|USD|EUR|€|\$)(?![\p{L}\d])/giu;

/** Amounts as whole kuruş: `50.000 TL`, `50.000,00 TL`, `50000 TL` and `50 000,00 TL` are the same amount. `ham` is the words as written. */
export function kanonikTutarlar(metin: string): { kurus: number; ham: string }[] {
  const sonuc: { kurus: number; ham: string }[] = [];
  for (const m of metin.matchAll(PARA)) {
    const lira = Number((m[1] ?? "").replace(/[.   ]/g, ""));
    const kr = Number((m[2] ?? "0").padEnd(2, "0").slice(0, 2));
    if (Number.isFinite(lira) && lira > 0) sonuc.push({ kurus: lira * 100 + kr, ham: m[0].trim() });
  }
  return sonuc;
}

const SAYI = "\\d{1,6}(?:[.,]\\d{1,2})?";
// on folded text (Turkish letters flattened, same length): the stem of a unit word, its suffix is free except for "ay", which needs its own list
const BIRIM = "(is\\s*gun[u]?|gun|yil|hafta|saat|dakika|taksit|adet|metre\\s*kare|metrekare)[a-z]*(?![a-z\\d])|(ay)(?:lik|in|da|de|dan|den|[aei])?(?![a-z\\d])|(kez|defa)(?![a-z\\d])|(m2|m\u00b2)(?![a-z\\d])";

function birimAnahtari(katlanmis: string): string {
  const k = katlanmis.replace(/\u00b2/g, "2").replace(/\s+/g, " ");
  if (k.startsWith("is gun")) return "isgunu";
  if (k.startsWith("gun")) return "gun";
  if (k.startsWith("yil")) return "yil";
  if (k.startsWith("m2") || k.startsWith("metre")) return "m2";
  if (k === "kez" || k === "defa") return "kez";
  return k;
}

const sayiAnahtari = (ham: string): string => String(Number(ham.replace(",", ".")));

/**
 * Quantities written as a number and a unit word: durations (`45 gün`, `3 ay`, `2 yıl`, `10 iş günü`), counts (`3 taksit`), areas
 * (`150 m²`) and percentages (`%20`, `% 20`, `20%`, `yüzde 20`). `anahtar` is one canonical form (`45|gun`, `%|20`, `150|m2`), so
 * the same quantity written another way in a source counts as seen. Paragraph numbers, article numbers and years never match:
 * a number counts only when a unit word follows it.
 */
export function kanonikMiktarlar(metin: string): { anahtar: string; ham: string }[] {
  const k = katla(metin);
  const bulunan: { bas: number; son: number; anahtar: string; ham: string }[] = [];
  const ekle = (m: RegExpMatchArray, anahtar: string, ham: string): void => {
    const bas = m.index ?? 0;
    bulunan.push({ bas, son: bas + m[0].length, anahtar, ham });
  };
  for (const m of k.matchAll(new RegExp(`%\\s*(${SAYI})(?![\\d])`, "g"))) ekle(m, `%|${sayiAnahtari(m[1] ?? "")}`, metin.slice(m.index, (m.index ?? 0) + m[0].length));
  for (const m of k.matchAll(new RegExp(`(?<![\\d.,/%])(${SAYI})\\s*%`, "g"))) ekle(m, `%|${sayiAnahtari(m[1] ?? "")}`, metin.slice(m.index, (m.index ?? 0) + m[0].length));
  for (const m of k.matchAll(new RegExp(`(?<![a-z])yuzde\\s*(${SAYI})(?![\\d])`, "g"))) ekle(m, `%|${sayiAnahtari(m[1] ?? "")}`, metin.slice(m.index, (m.index ?? 0) + m[0].length));
  for (const m of k.matchAll(new RegExp(`(?<![\\d.,/%:-])(${SAYI})\\s*(?:${BIRIM})`, "g"))) {
    const sayi = m[1] ?? "";
    const kok = m[2] ?? m[3] ?? m[4] ?? m[5] ?? "";
    const birim = birimAnahtari(kok);
    if (birim === "yil" && /^(?:19|20)\d{2}$/.test(sayi)) continue; // a year ("2026 yılında") is part of a date
    const bas = m.index ?? 0;
    const kokBas = bas + m[0].indexOf(kok, sayi.length);
    ekle(m, `${sayiAnahtari(sayi)}|${birim}`, `${metin.slice(bas, bas + sayi.length)} ${metin.slice(kokBas, kokBas + kok.length)}`);
  }
  // a match inside another (a "%20" read twice) is kept once; the order is the order of the text
  bulunan.sort((a, b) => a.bas - b.bas || b.son - a.son);
  const sonuc: { anahtar: string; ham: string }[] = [];
  let enSon = -1;
  for (const b of bulunan) {
    if (b.bas < enSon) continue;
    enSon = b.son;
    sonuc.push({ anahtar: b.anahtar, ham: b.ham });
  }
  return sonuc;
}

const BASLIK = /^kontrol\s+edilecekler\s*:?\s*$/iu;
const MADDE = /^\s*(?:[-*•]|\d+[.)])\s+/;

/**
 * Splits the lawyer's checks off a paper. The paper ends at the last line that holds only `---`; what follows is taken as the
 * checks when it begins with the heading "Kontrol edilecekler" or is made only of list lines. A `---` that begins something else stays.
 */
export function kontrolAyraciAyir(ham: string): { temizMetin: string; kontrolNotlari: string[] } {
  const metin = ham.trim();
  const satirlar = metin.split(/\r?\n/);
  for (let i = satirlar.length - 1; i >= 0; i--) {
    if (!/^\s*-{3,}\s*$/.test(satirlar[i] ?? "")) continue;
    const kalan = satirlar.slice(i + 1).filter((s) => s.trim() !== "");
    const baslikli = kalan.length > 0 && BASLIK.test((kalan[0] ?? "").trim());
    const maddeler = kalan.length > 0 && kalan.length <= 20 && kalan.every((s) => MADDE.test(s));
    if (!baslikli && !maddeler) return { temizMetin: metin, kontrolNotlari: [] };
    const notlar = (baslikli ? kalan.slice(1) : kalan).map((s) => s.replace(MADDE, "").trim()).filter(Boolean);
    return { temizMetin: satirlar.slice(0, i).join("\n").trim(), kontrolNotlari: notlar };
  }
  return { temizMetin: metin, kontrolNotlari: [] };
}

/** True when a quote is found in the source (already folded): whole, or every part between ellipses in order and near each other. */
export function alintiVarMi(alinti: string, kaynakKatlanmis: string): boolean {
  const temiz = katlaBosluk(alinti.replace(/[“”"«»]/g, ""));
  if (temiz.length < 18) return true;
  const parcalar = temiz.split(/\.\.\.|…|\[\.\.\.\]/).map((x) => x.trim()).filter((x) => x.length >= 12);
  if (parcalar.length === 0) return kaynakKatlanmis.includes(temiz);
  let konum = 0;
  for (const p of parcalar) {
    const bul = kaynakKatlanmis.indexOf(p, konum);
    if (bul < 0 || (konum > 0 && bul - konum > 800)) return false;
    konum = bul + p.length;
  }
  return true;
}
