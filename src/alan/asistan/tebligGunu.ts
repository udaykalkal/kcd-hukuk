import { katla } from "../../cekirdek/katla";

const AYLAR = "ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik";
const TARIH_SAYILI = /\b\d{1,2}[./]\d{1,2}[./]\d{4}\b/g;
const TARIH_AYLI = new RegExp(`(?<!\\d)\\d{1,2}\\s+(?:${AYLAR})(?![a-z])`, "g");

const RET = /(?<![a-z])(?:son\s+gun|teblig\s+(?:edilemedi|edilmedi|edilecek|olunacak|yapilacak|yapilamadi)|tebligine\s+kadar|tarihine\s+kadar)(?![a-z])/;
const TEBLIG_ETIKET = /(?<![a-z])teblig(?:at)?\s+(?:tarihi|gunu)(?![a-z])/;
const TEBLIG_FIIL = /(?<![a-z])teblig\s+(?:edildi|edilmistir|olundu|olunmustur|yapildi|yapilmistir|alindi|alinmistir)(?![a-z])/;

/**
 * Decides whether a line or sentence explicitly states that its ONE date is the day of service (2.35 Y6).
 * Strict: any doubt (two dates, a last day, a hearing day, future/failed service) returns false so the form leaves the field empty.
 */
export function tebligGunuMu(metin: string): boolean {
  const k = katla(metin);
  const tarihSayisi = (k.match(TARIH_SAYILI)?.length ?? 0) + (k.match(TARIH_AYLI)?.length ?? 0);
  if (tarihSayisi !== 1) return false;
  if (RET.test(k)) return false;
  return TEBLIG_ETIKET.test(k) || TEBLIG_FIIL.test(k);
}
