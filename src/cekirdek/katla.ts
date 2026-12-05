/**
 * The one Turkish folding helper of the program: Turkish letters flattened to plain ones, lower case, same length.
 * It is the way the case-law service folds, so a search word matches the same way on both sides. Pure.
 */
const TR = new Map<string, string>(Object.entries({ ı: "i", İ: "i", ş: "s", Ş: "s", ğ: "g", Ğ: "g", ü: "u", Ü: "u", ö: "o", Ö: "o", ç: "c", Ç: "c", â: "a", Â: "a", î: "i", Î: "i", û: "u", Û: "u" }));

export function katla(t: string): string {
  let s = "";
  for (const c of t) s += TR.get(c) ?? c;
  return s.toLowerCase();
}

/** Every place `aranan` stands in `metin`, whatever its capitals and Turkish marks: places in the text as written, none overlapping. */
export function yerleriBul(metin: string, aranan: string): { bas: number; son: number }[] {
  const t = katla(aranan.trim());
  const yerler: { bas: number; son: number }[] = [];
  if (!t) return yerler;
  // `katla` keeps the length, so a place in the folded text is the same place in the text as written
  const duz = katla(metin);
  for (let i = duz.indexOf(t); i >= 0; i = duz.indexOf(t, i + t.length)) yerler.push({ bas: i, son: i + t.length });
  return yerler;
}
