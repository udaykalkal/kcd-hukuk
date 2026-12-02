/**
 * A name as a person writes it. The office keeps some names in capitals ("AHMET YILMAZ"); a letter or a greeting must not
 * shout them. Only an all-capitals name is changed (Turkish letters: I → ı, İ → i); a name already in mixed case stays as typed,
 * and an abbreviation with inner dots ("A.Ş.") stays as written. The stored value is never touched.
 */
export function goruntuAdi(ad: string): string {
  // several clients in one cell, written "1-AD SOYAD 2-AD SOYAD": each is a name of its own, joined as a person would say it
  const numarali = ad.trim().split(/(?:^|\s)\d{1,2}\s*[-–.)]\s*(?=\S)/).map((p) => p.trim()).filter(Boolean);
  if (/^\d{1,2}\s*[-–.)]/.test(ad.trim()) && numarali.length > 0) {
    const adlar = numarali.map((p) => goruntuAdi(p));
    return adlar.length < 3 ? adlar.join(" ve ") : `${adlar.slice(0, -1).join(", ")} ve ${adlar[adlar.length - 1]}`;
  }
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
