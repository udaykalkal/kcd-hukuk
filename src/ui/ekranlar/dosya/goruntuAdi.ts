/**
 * A name as a person writes it. The office keeps some names in capitals ("AHMET YILMAZ"); a letter or a greeting must not
 * shout them. Only an all-capitals name is changed (Turkish letters: I → ı, İ → i); a name already in mixed case stays as typed,
 * and an abbreviation with inner dots ("A.Ş.") stays as written. The stored value is never touched.
 */
export function goruntuAdi(ad: string): string {
  const temiz = ad.trim();
  if (temiz === "" || temiz !== temiz.toLocaleUpperCase("tr")) return temiz;
  return temiz
    .split(/(\s+)/)
    .map((p) => {
      if (/^\s*$/.test(p) || /\p{L}\.\p{L}/u.test(p)) return p;
      if (p === "VE") return "ve";
      const [ilk = "", ...geri] = [...p];
      return ilk.toLocaleUpperCase("tr") + geri.join("").toLocaleLowerCase("tr");
    })
    .join("");
}
