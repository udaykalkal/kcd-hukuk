import { baslikNorm } from "../../cekirdek/metin";
import { bosluk, buyuk, kucuk } from "./harf";
import { anahtar } from "./harf";
import { birak, soruVer, sonuc, type Yazim } from "./tip";

/** A member of the team: the short name, and the full name when the team list has it. */
export type EkipUyesi = string | { kisa: string; ad?: string };

const kisaOf = (e: EkipUyesi): string => (typeof e === "string" ? e : e.kisa);
const adOf = (e: EkipUyesi): string => (typeof e === "string" ? "" : (e.ad ?? ""));

const UNVANLAR = ["av", "avukat", "stj", "stajyer"];

/** The words of a name, folded to plain A–Z (ş→s, ğ→g, ı and İ→i …), without a title such as "Av." or "Stj.". */
function kelimeAnahtari(s: string): string[] {
  return baslikNorm(s).split(" ").filter((w) => w !== "" && !UNVANLAR.includes(w.toLowerCase()));
}

/**
 * Sorumlu, atayan, katılan, kim: the team's short name. The text is compared folded to plain letters, a title ("Av.", "Stj.")
 * dropped. Placed in this order: the full name, the short name, any words of a name that fit exactly one member (first name
 * alone, first + last, first + middle), then the initials of a full name when exactly one member fits. Two members fitting
 * is a question naming both. Null when nobody fits.
 */
export function sorumluKisa(girdi: string, ekip: readonly EkipUyesi[]): Yazim | null {
  const s = bosluk(girdi);
  if (!s) return null;
  const kelimeler = kelimeAnahtari(s);
  if (kelimeler.length === 0) return null;
  const birlesik = kelimeler.join("");
  const sec = (liste: readonly EkipUyesi[]): Yazim | null => {
    if (liste.length === 0) return null;
    const kisalar = [...new Set(liste.map(kisaOf))];
    return kisalar.length === 1 ? sonuc(girdi, kisalar[0] ?? "") : soruVer(girdi, `Birden çok kişiye uyuyor: ${kisalar.join(", ")}.`);
  };
  const tam = sec(ekip.filter((e) => adOf(e) !== "" && kelimeAnahtari(adOf(e)).join("") === birlesik));
  if (tam) return tam;
  const kisa = sec(ekip.filter((e) => kelimeAnahtari(kisaOf(e)).join("") === birlesik));
  if (kisa) return kisa;
  const altKume = sec(ekip.filter((e) => adOf(e) !== "" && kelimeler.every((w) => kelimeAnahtari(adOf(e)).includes(w))));
  if (altKume) return altKume;
  if (kelimeler.length < 2) return null;
  const bas = kelimeler.map((k) => Array.from(k)[0] ?? "").join("");
  return sec(ekip.filter((e) => kelimeAnahtari(kisaOf(e)).join("") === bas));
}

/** Büro, durum, tür, aşama, kanal: a value of the short list in the list's spelling; a value not in the list is a question. */
export function listeDegeri(girdi: string, liste: readonly string[]): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  const bulunan = liste.find((x) => x === s) ?? liste.find((x) => kucuk(x) === kucuk(s)) ?? liste.find((x) => anahtar(x) === anahtar(s));
  if (bulunan === undefined) return birak(girdi, "listeDisi");
  return sonuc(girdi, bulunan);
}

/** One phone number in its written form, or null: Turkish "+90 5XX XXX XX XX", abroad in international form ("+1 310 710 8662"). */
function tekTelefon(girdi: string): string | null {
  const x = bosluk(girdi);
  if (!x || /\p{L}/u.test(x)) return null;
  const d0 = x.replace(/[^\d+]/g, "");
  const yurtdisi = (d0.startsWith("+") && !d0.startsWith("+90")) || (d0.startsWith("00") && !d0.startsWith("0090"));
  if (yurtdisi) {
    const rakam = d0.replace(/^\+|^00/, "");
    if (rakam.length < 7 || rakam.length > 15) return null;
    return `+${x.replace(/^\s*(\+|00)/, "").replace(/[()\-.]/g, " ").replace(/\s+/g, " ").trim()}`;
  }
  let d = d0.replace(/\D/g, "");
  if (d.startsWith("0090")) d = d.slice(4);
  else if (d.startsWith("90") && d.length === 12) d = d.slice(2);
  else if (d.startsWith("0") && d.length === 11) d = d.slice(1);
  if (d.length !== 10 || !/^[2-58]/.test(d)) return null;
  return `+90 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
}

/** Phone: one number, or two in one cell ("n1 / n2", "n1; n2") as first and second; a number abroad is a valid number. What is not a number is kept as typed. */
export function telefon(girdi: string): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  const bolunmus = s.split(/\s*[/;,&]\s*|\s+-\s+|\s+ve\s+/).filter(Boolean);
  const liste = bolunmus.map(tekTelefon);
  if (liste.length === 0 || liste.length > 2 || liste.some((n) => n === null)) return birak(girdi, "telefon");
  const sayilar = liste as string[];
  return { ...sonuc(girdi, sayilar.join("; ")), ...(sayilar.length > 1 ? { parcalar: sayilar } : {}) };
}

const EPOSTA = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/** E-mail: lower case, no spaces; several addresses are joined with "; "; a malformed one is a question. */
export function eposta(girdi: string): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  const parcalar = s.split(/[;,]|\s+(?=\S+@)/).map((p) => p.replace(/^mailto:/i, "").replace(/\s+/g, "").replace(/İ/g, "i").toLowerCase()).filter(Boolean);
  if (parcalar.length === 0 || !parcalar.every((p) => EPOSTA.test(p))) return birak(girdi, "eposta");
  return sonuc(girdi, parcalar.join("; "));
}

/** Record number: letter, dash, at least four digits, no device tag ("G-0074-kk" → "G-0074"). */
export function kayitNo(girdi: string): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  const m = /^([A-Za-z])\s*[-–]?\s*(\d{1,6})(?:\s*[-–]\s*[A-Za-z][A-Za-z0-9]{0,3})?$/.exec(s);
  if (!m) return birak(girdi, "kayitNo");
  return sonuc(girdi, `${buyuk(m[1] ?? "")}-${(m[2] ?? "").padStart(4, "0")}`);
}
