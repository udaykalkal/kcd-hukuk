import { katla } from "../../../cekirdek/katla";

/** An answer this long can become a paper whatever the job was (02-ASISTAN.md section 3). */
export const UZUN_YANIT = 250;

const KAGIT_BASLIGI = /^(?:sayin\b|aciklamalar\b|sonuc ve istem\b|hukuki nedenler\b|delil(?:ler)?\b|davaci\b|davali\b|konu\s*:|ihtar(?:name)?\b|vekaletname\b)/m;

/** True when the text carries the headings of a paper (addressee, "AÇIKLAMALAR", "SONUÇ VE İSTEM"…). */
export function kagitBasligiVar(metin: string): boolean {
  return KAGIT_BASLIGI.test(katla(metin).replace(/^[ \t]+/gm, ""));
}

/** "Belge olarak aç" on a long answer or one with a paper's headings, and on every answer the job meant as a paper. */
export function belgeOlarakAcilabilir(metin: string, kagitIsi: boolean, duzenleme = false): boolean {
  // an edit belongs in the paper it was asked about, not in a new one
  if (duzenleme) return false;
  return kagitIsi || metin.trim().length >= UZUN_YANIT || kagitBasligiVar(metin);
}

/** The title and the first lines of a paper's card: its first line, and the next few that carry words. */
export function kartOzeti(metin: string, satirSayisi = 6): { baslik: string; satirlar: string[]; kalan: number } {
  const satirlar = metin.split("\n").map((s) => s.trim()).filter(Boolean);
  const [ilk = "", ...gerisi] = satirlar;
  return { baslik: ilk.length > 90 ? `${ilk.slice(0, 87)}…` : ilk, satirlar: gerisi.slice(0, satirSayisi), kalan: Math.max(0, gerisi.length - satirSayisi) };
}

/** The name of an open deadline as the suggestion "{süre} dilekçesi" needs it: no "Süre ·" lead and no "dilekçesi" of its own ("Süre · Cevaba cevap dilekçesi" gives "Cevaba cevap"). */
export function sureAdiTemizle(ne: string): string {
  return ne.replace(/^\s*Süre\s*·\s*/i, "").replace(/\s+dilekçe(?:si)?\s*$/i, "").trim();
}
