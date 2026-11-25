import type { DonemId } from "./maliDurum";

/** How a period is named next to a figure: "bu yıl", "tüm yıllar" (docs/PLAN.md U26: every count names its period). */
export const donemAdi = (d: DonemId): string => ({ buAy: "bu ay", buYil: "bu yıl", gecenYil: "geçen yıl", tumu: "tüm yıllar", aralik: "seçilen aralık" })[d];

const AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"] as const;
// the months ending in a soft sound take "-dan / -da / -den / -de"; the others "-tan / -ta" (Ocak'tan, Kasım'dan, Eylül'den)
const EK_DAN = ["tan", "tan", "tan", "dan", "tan", "dan", "dan", "tan", "den", "den", "dan", "tan"] as const;
const EK_DA = ["ta", "ta", "ta", "da", "ta", "da", "da", "ta", "de", "de", "da", "ta"] as const;

/** "2026-11" → "Kasım". */
export const ayYalin = (ay: string): string => AY[Number(ay.slice(5, 7)) - 1] ?? "";
/** "2026-10" → "Ekim'den". */
export const ayDan = (ay: string): string => `${ayYalin(ay)}'${EK_DAN[Number(ay.slice(5, 7)) - 1] ?? ""}`;
/** "2026-11" → "Kasım'da". */
export const ayDa = (ay: string): string => `${ayYalin(ay)}'${EK_DA[Number(ay.slice(5, 7)) - 1] ?? ""}`;
/** The short month for a chart axis: "Oca", "Şub". */
export const ayUc = (ay: string): string => ayYalin(ay).slice(0, 3);

const BIRIM = ["ı", "i", "si", "ü", "ü", "i", "sı", "si", "i", "u"] as const; // sıfır, bir, iki, üç, dört, beş, altı, yedi, sekiz, dokuz
const ONLUK = ["", "u", "si", "u", "ı", "si", "ı", "i", "i", "ı"] as const; // on, yirmi, otuz, kırk, elli, altmış, yetmiş, seksen, doksan

/** A count with its possessive ending, as it is said: "11'i", "63'ü", "5'i", "20'si", "100'ü". */
export function sayiIyelik(n: number): string {
  const son = n % 10;
  if (son !== 0) return `${n}'${BIRIM[son]}`;
  if (n === 0) return `${n}'ı`;
  const onluk = Math.floor(n / 10) % 10;
  return `${n}'${onluk === 0 ? "ü" : ONLUK[onluk]}`;
}

/** A change as the cards write it: "▲ %12", "▼ %9"; none when there is nothing to compare with. */
export const degisimMetni = (yuzde: number | null): string | null => (yuzde === null ? null : `${yuzde >= 0 ? "▲" : "▼"} %${Math.abs(yuzde)}`);

/** A share in basis points as "%12,3" (no decimals for a whole percent). */
export const payMetni = (bp: number): string => `%${(bp / 100).toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`;
