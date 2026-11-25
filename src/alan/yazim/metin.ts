import { basHarf, bosluk, buyuk, kelimeler, kucuk, tamKucuk } from "./harf";
import { BUYUK_KALANLAR, yerAdi } from "./yer";
import { sonuc, type MetinYazim, type Yazim } from "./tip";

const ILK_HARF = /\p{L}/u;

/** The first letter of the text, in capitals (only when the text begins with a letter). */
function ilkBuyuk(s: string): string {
  const c = Array.from(s);
  return c[0] && ILK_HARF.test(c[0]) ? buyuk(c[0]) + c.slice(1).join("") : s;
}

/** All-capitals text, written as a sentence: known places keep their capital, abbreviations stay in capitals. */
function cumleYap(s: string): string {
  return kelimeler(s, (w) => {
    const k = kucuk(w);
    if (BUYUK_KALANLAR.includes(k)) return buyuk(w);
    const yer = yerAdi(w);
    return yer ? basHarf(yer) : k;
  });
}

const basligaBenzer = (w: string): boolean => /^\p{Lu}[^\p{Lu}]*$/u.test(w) || tamKucuk(w);

/** Inside a bracket of three words or more, Title Case becomes lower case: "(İşçi İle İşveren …)" → "(işçi ile işveren …)". */
function parantezKucult(s: string): string {
  return s.replace(/\(([^()]*)\)/g, (tam, ic: string) => {
    const w = ic.match(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu) ?? [];
    if (w.length < 3 || !w.every((x) => basligaBenzer(x))) return tam;
    return `(${kelimeler(ic, (x) => (BUYUK_KALANLAR.includes(kucuk(x)) ? x : kucuk(x)))})`;
  });
}

/** Dosya konu: sentence case, no trailing full stop. (A court or a party repeated inside it is not touched.) */
export function konu(girdi: string): Yazim {
  let s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  if (s === buyuk(s)) s = cumleYap(s);
  else s = parantezKucult(s);
  s = ilkBuyuk(s);
  const son = /([\p{L}]+)\.$/u.exec(s);
  if (son && son[1] && Array.from(son[1]).length >= 4 && !/\p{L}\.\p{L}/u.test(son[1])) s = s.slice(0, -1);
  return sonuc(girdi, s.replace(/\s+([,;)])/g, "$1"));
}

const KAYNAK_SOZLERI = ["drive incelemesi", "takvim", "agent", "içe aktarım", "içe aktarma"];

function tarihYaz(s: string): string {
  const gecerli = (g: number, a: number) => a >= 1 && a <= 12 && g >= 1 && g <= 31;
  const iki = (n: string) => n.padStart(2, "0");
  return s
    .replace(/(?<![\d.\-/])(\d{4})-(\d{2})-(\d{2})(?![\d])/g, (t, y: string, a: string, g: string) => (gecerli(Number(g), Number(a)) ? `${g}.${a}.${y}` : t))
    .replace(/(?<![\d.\-/])(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?![\d])/g, (t, g: string, a: string, y: string) =>
      gecerli(Number(g), Number(a)) ? `${iki(g)}.${iki(a)}.${y.length === 2 ? `20${y}` : y}` : t,
    )
    .replace(/(?<![\d:.])(\d{1,2}):(\d{2})(?![\d:])/g, (t, h: string, m: string) => (Number(h) < 24 && Number(m) < 60 ? `${iki(h)}:${m}` : t));
}

/** Görev / toplantı / not text: capital first letter, single spaces, GG.AA.YYYY dates, SS:DD hours; a trailing source note goes to `kaynak`. */
export function isMetni(girdi: string): MetinYazim {
  // line breaks of a longer note stay; each line has single spaces
  let s = girdi.replace(/\r\n?/g, "\n").split("\n").map(bosluk).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  let kaynak: string | undefined;
  const not = /\s*\(([^()]*?)\s*[—–-]\s*kontrol edin\)$/iu.exec(s);
  if (not && not.index > 0) {
    kaynak = bosluk(not[1] ?? "");
    s = s.slice(0, not.index).trim();
  } else {
    const k = /\s*\(([^()]*)\)$/u.exec(s);
    if (k && k.index > 0 && KAYNAK_SOZLERI.includes(kucuk(bosluk(k[1] ?? "")))) {
      kaynak = bosluk(k[1] ?? "");
      s = s.slice(0, k.index).trim();
    }
  }
  s = ilkBuyuk(tarihYaz(s));
  return { ...sonuc(girdi, s), ...(kaynak ? { kaynak } : {}) };
}
