const AYLAR = ["ocak", "subat", "mart", "nisan", "mayis", "haziran", "temmuz", "agustos", "eylul", "ekim", "kasim", "aralik"];
const duz = (s: string): string => s.trim().toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/\s+/g, " ");

/**
 * The month of an AY cell as `YYYY-AA`, or "" when it is not one. Reads "Şubat 2026" (any casing, with or without Turkish
 * letters), "02.2026", "2/2026" and "2026-02". (The import has a rule of its own for the same cell; this copy is local to Mali.)
 */
export function ayOku(ham: string): string {
  const s = duz(ham);
  const iki = (n: number): string => String(n).padStart(2, "0");
  let m = /^([a-z]+)\s+(\d{4})$/.exec(s);
  if (m) {
    const i = AYLAR.indexOf(m[1] ?? "");
    return i < 0 ? "" : `${m[2]}-${iki(i + 1)}`;
  }
  m = /^(\d{1,2})[./](\d{4})$/.exec(s);
  if (m) return Number(m[1]) >= 1 && Number(m[1]) <= 12 ? `${m[2]}-${iki(Number(m[1]))}` : "";
  m = /^(\d{4})-(\d{2})$/.exec(s);
  if (m) return Number(m[2]) >= 1 && Number(m[2]) <= 12 ? s : "";
  return "";
}

/** The last day of a month `YYYY-AA`, as `YYYY-AA-GG`. */
export function ayinSonGunu(ay: string): string {
  const son = new Date(Date.UTC(Number(ay.slice(0, 4)), Number(ay.slice(5, 7)), 0)).getUTCDate();
  return `${ay}-${String(son).padStart(2, "0")}`;
}
