import { liraMetni } from "../../../cekirdek/para";

/** "1.250,00 TL · 300,00 USD" from kuruş by currency. */
export const tutarMetni = (t: Record<string, number>): string =>
  Object.entries(t).filter(([, k]) => k !== 0).map(([b, k]) => `${liraMetni(k as never)} ${b === "TRY" ? "TL" : b}`).join(" · ");

/** "2019–2026", or the one year. */
export const yilAraligi = (y: readonly string[]): string => (y.length === 0 ? "" : y.length === 1 ? (y[0] ?? "") : `${y[0]}–${y[y.length - 1]}`);
