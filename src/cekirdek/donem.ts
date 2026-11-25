/** The month names, folded (no Turkish letters, lower case): index + 1 is the month. */
const AYLAR = ["ocak", "subat", "mart", "nisan", "mayis", "haziran", "temmuz", "agustos", "eylul", "ekim", "kasim", "aralik"];

const KATLA: Readonly<Record<string, string>> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
const kat = (s: string): string => s.toLocaleLowerCase("tr").replace(/[çğıöşüâîû]/g, (c) => KATLA[c] ?? c).replace(/\s+/g, " ").trim();

const yilYap = (y: string): number => (y.length === 2 ? 2000 + Number(y) : Number(y));
const biçim = (y: number, a: number): string | null => (a >= 1 && a <= 12 && y >= 1900 && y <= 2200 ? `${y}-${String(a).padStart(2, "0")}` : null);

/**
 * The month a month column says, as `YYYY-MM`: "Şubat 2026" in any casing, with the year in two or four digits, a short name ("Eki 2025"),
 * "02.2026" and "2026-02". A month with no year, or anything else, is not read (null).
 */
export function ayOku(ham: string): string | null {
  const s = kat(ham);
  if (s === "") return null;
  let m = /^([a-z]{3,})\.?[\s./-]*(\d{4}|\d{2})$/.exec(s);
  if (m) {
    const ad = m[1] ?? "";
    const i = AYLAR.findIndex((x) => x === ad || (ad.length >= 3 && x.startsWith(ad)));
    return i < 0 ? null : biçim(yilYap(m[2] ?? ""), i + 1);
  }
  m = /^(\d{1,2})[./-](\d{4}|\d{2})$/.exec(s);
  if (m) return biçim(yilYap(m[2] ?? ""), Number(m[1]));
  m = /^(\d{4})[./-](\d{1,2})$/.exec(s);
  if (m) return biçim(Number(m[1]), Number(m[2]));
  return null;
}

export interface Donem {
  /** `YYYY-MM`: from the date when there is one, else from the month column. */
  donem?: string;
  /** The month the AY cell names, kept when it differs from the date's month. */
  ayDonemi?: string;
  /** The AY text when it could not be read. */
  ayMetni?: string;
  /** Date and month column name different months. */
  uyusmuyor: boolean;
  /** The time is known only from the month column. */
  sadeceAy: boolean;
}

/** The one rule for the month of a row: the date decides; the month column fills in when there is no date. Used by the import and by the program's list. */
export function donemBul(tarihIso: string | undefined, ayHam: string): Donem {
  const tarih = tarihIso && /^\d{4}-\d{2}/.test(tarihIso) ? tarihIso.slice(0, 7) : undefined;
  const ay = ayHam.trim() === "" ? undefined : ayOku(ayHam);
  const okunmadi = ayHam.trim() !== "" && ay === null;
  if (tarih) {
    const fark = ay && ay !== tarih;
    return { donem: tarih, ...(fark ? { ayDonemi: ay } : {}), ...(okunmadi ? { ayMetni: ayHam.trim() } : {}), uyusmuyor: !!fark, sadeceAy: false };
  }
  if (ay) return { donem: ay, uyusmuyor: false, sadeceAy: true };
  return { ...(okunmadi ? { ayMetni: ayHam.trim() } : {}), uyusmuyor: false, sadeceAy: false };
}

/** The year a record counts in, from its `donem` or its date; "tarihsiz" when it has neither. */
export const donemYili = (r: Readonly<Record<string, unknown>>): string => {
  const x = typeof r.donem === "string" ? r.donem : typeof r.tarih === "string" ? r.tarih : "";
  return /^\d{4}-/.test(x) ? x.slice(0, 4) : "tarihsiz";
};

/** The last day of a month `YYYY-AA`, as `YYYY-AA-GG`. */
export function ayinSonGunu(ay: string): string {
  const son = new Date(Date.UTC(Number(ay.slice(0, 4)), Number(ay.slice(5, 7)), 0)).getUTCDate();
  return `${ay}-${String(son).padStart(2, "0")}`;
}
