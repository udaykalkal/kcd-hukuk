import { katla } from "../../cekirdek/katla";

const AYLAR = "ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik";
const TARIH_SAYILI = /\b\d{1,2}[./]\d{1,2}[./]\d{4}\b/g;
const TARIH_AYLI = new RegExp(`(?<!\\d)\\d{1,2}\\s+(?:${AYLAR})(?![a-z])`, "g");
const GUN = `(?:(?<![\\d./])\\d{1,2}[./]\\d{1,2}[./]\\d{4}|(?<!\\d)\\d{1,2}\\s+(?:${AYLAR})(?![a-z])(?:\\s+\\d{4})?)(?!\\d)`;

/** Words that may stand between the day and "tebliğ edildi": the paper served, who received it, and how. Any other word may
 *  mean the day belongs to something else ("tarihli", "duruşma", "süresi", "doluyor", "sona erer"). */
const ARADAKI = [
  "odeme|emri|emrinin|icra|gerekceli|karar|karari|ara|kisa|dava|dilekcesi|cevap|replik|duplik|bilirkisi|raporu|ek|kok",
  "tensip|zapti|ihtar|ihtarname|ihtarnamesi|ihbarname|ihbarnamesi|iddianame|ilam|ilami|hukum|evrak|muzekkere|davetiye|davetiyesi",
  "kiymet|takdiri|satis|ilani|haciz|istinaf|temyiz|mahkeme|fesih|bildirimi|tebligat|ve",
  "borcluya|borclu|muvekkile|muvekkil|muvekkilime|muvekkilimize|muvekkillere|tarafimiza|tarafima|vekile|vekili|vekiline|vekilimize",
  "davaliya|davali|davaciya|davaci|saniga|sirkete|kendisine|asile|asil|bize|bana|karsi|tarafa|adresine|adresinde",
  "usulune|uygun|olarak|usulen|bizzat|uets|e-tebligat|elektronik|yoluyla|uzerinden|ile|posta|muhtara|kapiya",
].join("|");

const FIIL = "teblig\\s+(?:edildi|edilmistir|olundu|olunmustur|yapildi|yapilmistir|alindi|alinmistir)(?![a-z])(?!\\s*(?:mi(?![a-z])|miydi|say|\\?))";

/** "04.12.2026 tarihinde ödeme emri borçluya tebliğ edildi". */
const GUNDE_TEBLIG = new RegExp(
  `${GUN}(?:\\s?['’]?(?:ta|te|da|de|nda|nde)(?![a-z]))?(?:\\s*(?:gunu|gunde|tarihinde|tarihi itibari(?:yle|yla)|tarih itibari(?:yle|yla))(?![a-z]))?` +
    `(?:\\s*,?\\s*saat\\s+\\d{1,2}(?:[:.]\\d{2})?(?:['’]?(?:ta|te|da|de)(?![a-z]))?)?\\s*[:,|–—-]?(?:\\s*(?:${ARADAKI})(?![a-z])){0,10}\\s*(?<![a-z])${FIIL}`,
);
/** "Tebliğ tarihi: 04.12.2026". */
const ETIKETLI_GUN = new RegExp(
  `(?<![a-z])teblig(?:at)?\\s+(?:tarihi|gunu)\\s*(?:ise\\s+)?[:=–—-]?\\s*${GUN}(?!\\s+\\d{4})(?![\\s,]*(?:olacak|olabilir|degil|mi(?![a-z])|\\?))`,
);
/** Right before the day these make it another day: "duruşma günü 15.12.2026 tebliğ edildi". */
const BASKA_GUN = /(?<![a-z])(?:durusma[a-z]*|celse[a-z]*|kesif|vade[a-z]*|randevu[a-z]*|son)(?:\s+(?:gunu|tarihi))?\s*[:–—-]?\s*$/;

const RET = /(?<![a-z])(?:son\s+gun|teblig\s+(?:edilemedi|edilmedi|edilecek|olunacak|yapilacak|yapilamadi)|tebligine\s+kadar|tarihine\s+kadar)(?![a-z])/;

/**
 * Decides whether a line or sentence explicitly states that its ONE date is the day of service (2.35 Y6).
 * It is not enough that the line speaks of a service somewhere: the day itself must carry it. Any doubt (two dates, a last day,
 * a hearing day, future or failed service, other words between) returns false, so the form leaves the field empty.
 */
export function tebligGunuMu(metin: string): boolean {
  const k = katla(metin);
  const tarihSayisi = (k.match(TARIH_SAYILI)?.length ?? 0) + (k.match(TARIH_AYLI)?.length ?? 0);
  if (tarihSayisi !== 1) return false;
  if (RET.test(k)) return false;
  if (ETIKETLI_GUN.test(k)) return true;
  const m = GUNDE_TEBLIG.exec(k);
  return m !== null && !BASKA_GUN.test(k.slice(0, m.index));
}
