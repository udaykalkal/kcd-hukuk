import type { HesapGorunum } from "../../../servis/hesapla";

/**
 * The result as a paragraph a lawyer can paste into a dilekçe or a note: what was worked out, each step on its own line,
 * and the tables the figures came from with their dates.
 */
export function paragraf(baslik: string, sonuc: HesapGorunum, tabloSatirlari: readonly string[]): string {
  const satirlar: string[] = [`${baslik} hesabı`];
  if (sonuc.buyuk) satirlar.push(`Sonuç: ${sonuc.buyuk}${sonuc.alt ? ` (${sonuc.alt})` : ""}`);
  if (sonuc.ikinci) satirlar.push(`Anapara ile toplam: ${sonuc.ikinci}${sonuc.ikinciAlt ? ` (${sonuc.ikinciAlt})` : ""}`);
  satirlar.push(...sonuc.adimlar);
  if (tabloSatirlari.length > 0) satirlar.push(`Dayanak: ${tabloSatirlari.join("; ")}`);
  return satirlar.join("\n");
}
