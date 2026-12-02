/** Words a template name often carries with the wrong i / ı (typed on a keyboard that does not write Turkish). */
const DUZELT: Record<string, string> = {
  ıade: "iade",
  ışe: "işe",
  ıcra: "icra",
  ıtiraz: "itiraz",
  ıhtar: "ihtar",
  ıhtarname: "ihtarname",
  ıhtarnamesı: "ihtarnamesi",
  ıstınaf: "istinaf",
  ıptal: "iptal",
  ıhale: "ihale",
  dılekçe: "dilekçe",
  dılekçesı: "dilekçesi",
  dilekçesı: "dilekçesi",
  dilekçesi̇: "dilekçesi",
  sözleşmesı: "sözleşmesi",
  vekaletnamesı: "vekaletnamesi",
  cevap: "cevap",
};

/**
 * A template's name as a lawyer reads it: without the file ending, "_" as a space, the known i / ı slips mended, and the first
 * letter a capital by Turkish rules ("Işe ıade dava dilekçesı.udf" reads "İşe iade dava dilekçesi"). A name written in capitals
 * only is brought to a sentence. Nothing else is touched: the real file name stays as it is in Drive.
 */
export function sablonAdi(dosyaAdi: string): string {
  let ad = dosyaAdi.replace(/\.(docx|udf|txt|pdf|gdoc)$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim().normalize("NFC");
  if (ad === "") return dosyaAdi;
  const harfler = ad.replace(/[^\p{L}]/gu, "");
  if (harfler.length > 3 && harfler === harfler.toLocaleUpperCase("tr")) ad = ad.toLocaleLowerCase("tr");
  ad = ad
    .split(" ")
    .map((s) => {
      const k = s.toLocaleLowerCase("tr");
      return DUZELT[k] !== undefined && s === k ? DUZELT[k] : s.length > 1 && DUZELT[k] !== undefined && s.slice(1) === k.slice(1) ? DUZELT[k] : s;
    })
    .join(" ");
  // "Işe" (a capital dotless I that should have a dot) is mended with the word list above; the first letter is a Turkish capital
  const [ilk = "", ...gerisi] = [...ad];
  return ilk.toLocaleUpperCase("tr") + gerisi.join("");
}
