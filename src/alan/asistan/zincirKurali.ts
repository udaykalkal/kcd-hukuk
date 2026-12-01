import { katla } from "../../cekirdek/katla";

/** More than this many characters of source make a draft worth two steps (02-ASISTAN.md section 5, rule 7). */
export const ZINCIR_KAYNAK_ESIGI = 30_000;

/** The screen's own names of the jobs (`turKur` input `is`). */
export type KullaniciIsi = "sor" | "ozetle" | "karsilastir" | "takvim" | "eksik" | "arastir" | "gozden" | "emsal" | "dilekce" | "eposta" | "rapor" | "duzenle";

// stems on folded text (Turkish letters flattened), so "ıslah" and "islah" and "sözleşmesi" are one; a suffix after the stem is free
const ACIK_DUNYA = /(?<![a-z])(?:sozlesme|protokol|sulh|uzlasma|teklif|ibraname|feragat|muvafakat|azilname|kefalet|gizlilik|kvkk|hisse|islah|bedel\s+artirim|tehiri?-?\s*icra|meskeniyet|ihtiyati\s+(?:haciz|tedbir)|delil\s+tespiti|35\s*\/\s*a)/;

/** True when the request asks for a paper the program has no skeleton for (a contract, a settlement offer, a protocol, a special motion). */
export function acikDunyaBelgesiMi(soru: string): boolean {
  return ACIK_DUNYA.test(katla(soru));
}

/**
 * Two calls (a plan and checked facts, then the paper) only for a petition or paper written without a template, and only when it
 * pays: two or more documents, more than 30,000 characters of source, or an unusual paper. Pure; `turKur` and the request service
 * both use it.
 */
export function zincirGerekliMi(g: { is: KullaniciIsi; sablon: boolean; belgeSayisi: number; kaynakKarakter: number; soru: string }): boolean {
  if (g.is !== "dilekce" || g.sablon) return false;
  return g.belgeSayisi >= 2 || g.kaynakKarakter > ZINCIR_KAYNAK_ESIGI || acikDunyaBelgesiMi(g.soru);
}
