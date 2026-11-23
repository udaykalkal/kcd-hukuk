/** Heading match and empty cells (docs/sozlesme/genel.md §6.1, §8). */

const HARF: Record<string, string> = {
  İ: "I",
  I: "I",
  ı: "I",
  i: "I",
  Ş: "S",
  ş: "S",
  Ğ: "G",
  ğ: "G",
  Ü: "U",
  ü: "U",
  Ö: "O",
  ö: "O",
  Ç: "C",
  ç: "C",
};

/** Turkish fold to A–Z and digits. `E-POSTA` and `E POSTA` become the same key. */
export function baslikNorm(metin: string): string {
  let s = "";
  for (const ch of metin.normalize("NFC")) s += HARF[ch] ?? ch.toUpperCase();
  return s.replace(/[^A-Z0-9]+/g, " ").replace(/ +/g, " ").trim();
}

const BOS = new Set(["-", "_", "—", "–", "--", "N/A", "NA", "#N/A"]);

/** A blank cell, whitespace, or a placeholder the office types instead of empty. */
export function hucreBos(deger: string): boolean {
  const s = deger.normalize("NFC").trim();
  return s === "" || BOS.has(s.toUpperCase());
}
