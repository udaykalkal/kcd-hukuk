import { anahtar, bosluk, buyuk, kucuk } from "./harf";
import { soruVer, sonuc, type Yazim } from "./tip";

/** A member of the team: the short name, and the full name when the team list has it. */
export type EkipUyesi = string | { kisa: string; ad?: string };

const kisaOf = (e: EkipUyesi): string => (typeof e === "string" ? e : e.kisa);
const adOf = (e: EkipUyesi): string => (typeof e === "string" ? "" : (e.ad ?? ""));

/**
 * Sorumlu, atayan, katılan: the team's short name. The full name is matched first (folded, extra spaces ignored), then the short
 * name in any case, then the initials of a full name, only when exactly one member fits. Null when it cannot be placed.
 */
export function sorumluKisa(girdi: string, ekip: readonly EkipUyesi[]): Yazim | null {
  const s = bosluk(girdi);
  if (!s) return null;
  const tek = (liste: readonly EkipUyesi[]): string | null => {
    const kisalar = [...new Set(liste.map(kisaOf))];
    return kisalar.length === 1 ? (kisalar[0] ?? null) : null;
  };
  const ad = ekip.filter((e) => adOf(e) !== "" && anahtar(adOf(e)) === anahtar(s));
  if (ad.length > 0) {
    const k = tek(ad);
    return k === null ? null : sonuc(girdi, k);
  }
  const kisa = ekip.filter((e) => anahtar(kisaOf(e)) === anahtar(s));
  if (kisa.length > 0) {
    const k = tek(kisa);
    return k === null ? null : sonuc(girdi, k);
  }
  const kelimeler = s.split(/[^\p{L}]+/u).filter(Boolean);
  const bas = kelimeler.length >= 2 ? kelimeler.map((k) => Array.from(k)[0] ?? "").join("") : "";
  if (bas === "") return null;
  const k = tek(ekip.filter((e) => anahtar(kisaOf(e)) === anahtar(bas)));
  return k === null ? null : sonuc(girdi, k);
}

/** Büro, durum, tür, aşama, kanal: a value of the short list in the list's spelling; a value not in the list is a question. */
export function listeDegeri(girdi: string, liste: readonly string[]): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  const bulunan = liste.find((x) => x === s) ?? liste.find((x) => kucuk(x) === kucuk(s)) ?? liste.find((x) => anahtar(x) === anahtar(s));
  if (bulunan === undefined) return soruVer(girdi, "Bu değer listede yok.");
  return sonuc(girdi, bulunan);
}

/** Phone: "+90 5XX XXX XX XX" (a landline "+90 212 XXX XX XX"); anything that is not a ten-digit Turkish number is a question. */
export function telefon(girdi: string): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  if (/\p{L}/u.test(s) || /[/;,]/.test(s)) return soruVer(girdi, "Telefon yalnız rakamlardan oluşmalı; tek numara yazılmalı.");
  if (s.startsWith("+") && !s.replace(/[^\d+]/g, "").startsWith("+90")) return soruVer(girdi, "Türkiye dışı numara; elle denetlenmeli.");
  let d = s.replace(/\D/g, "");
  if (d.startsWith("0090")) d = d.slice(4);
  else if (d.startsWith("90") && d.length === 12) d = d.slice(2);
  else if (d.startsWith("0") && d.length === 11) d = d.slice(1);
  if (d.length !== 10 || !/^[2-58]/.test(d)) return soruVer(girdi, "Telefon on haneli olmalı (5XX XXX XX XX).");
  return sonuc(girdi, `+90 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`);
}

const EPOSTA = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/** E-mail: lower case, no spaces; several addresses are joined with "; "; a malformed one is a question. */
export function eposta(girdi: string): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  const parcalar = s.split(/[;,]|\s+(?=\S+@)/).map((p) => p.replace(/^mailto:/i, "").replace(/\s+/g, "").replace(/İ/g, "i").toLowerCase()).filter(Boolean);
  if (parcalar.length === 0 || !parcalar.every((p) => EPOSTA.test(p))) return soruVer(girdi, "Geçerli bir e-posta adresi değil.");
  return sonuc(girdi, parcalar.join("; "));
}

/** Record number: letter, dash, at least four digits, no device tag ("G-0074-kk" → "G-0074"). */
export function kayitNo(girdi: string): Yazim {
  const s = bosluk(girdi);
  if (!s) return sonuc(girdi, "");
  const m = /^([A-Za-z])\s*[-–]?\s*(\d{1,6})(?:\s*[-–]\s*[A-Za-z][A-Za-z0-9]{0,3})?$/.exec(s);
  if (!m) return soruVer(girdi, "Kayıt numarası harf, tire ve rakamlardan oluşmalı (örn. D-0347).");
  return sonuc(girdi, `${buyuk(m[1] ?? "")}-${(m[2] ?? "").padStart(4, "0")}`);
}
