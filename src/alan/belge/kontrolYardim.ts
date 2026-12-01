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
