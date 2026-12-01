import { ucretDonemi } from "./ucretDonemi";

/**
 * The severance ceiling is a dated table: one row per period, the row's name is `<start> – <end>` (like the minimum wage).
 * Before the table was dated the office stored ONE undated row. That row is read, without any change to the stored data, as
 * the half-year it was entered for.
 */
export const KIDEM_ESKI_AD = "Kıdem tazminatı tavanı";
/** The period of the one undated row stored before the table became dated (1 July – 31 December 2026). */
export const KIDEM_ESKI_DONEM = { bas: "2026-07-01", son: "2026-12-31" } as const; // yil-izinli: the one undated row stored before the table was dated is read as this half-year (stored data, no change)

/** The period a row of the severance-ceiling table stands for: its dated name, or the legacy undated row's half-year. */
export function kidemDonemi(a: string): { bas: string; son: string } | null {
  return ucretDonemi(a) ?? (a === KIDEM_ESKI_AD ? { ...KIDEM_ESKI_DONEM } : null);
}

export type KidemTavaniSecimi = { ok: true; b: string; bas: string; son: string } | { ok: false; neden: "yok" | "cakisma" };

/** The ceiling in force on a day: the one row whose period holds it. No row, or two rows, give no figure (never a guess). */
export function kidemTavaniGunde(satirlar: readonly { a: string; b: string }[], gun: string): KidemTavaniSecimi {
  const uyan = satirlar.flatMap((s) => {
    const d = kidemDonemi(s.a);
    return d && d.bas <= gun && gun <= d.son ? [{ b: s.b, ...d }] : [];
  });
  const ilk = uyan[0];
  if (!ilk) return { ok: false, neden: "yok" };
  return uyan.length === 1 ? { ok: true, ...ilk } : { ok: false, neden: "cakisma" };
}

/** The row to show where no day is known (the quiet single field): the newest period. */
export function kidemTavaniSonu(satirlar: readonly { a: string; b: string }[]): string | undefined {
  return [...satirlar].flatMap((s) => { const d = kidemDonemi(s.a); return d ? [{ b: s.b, bas: d.bas }] : []; }).sort((x, y) => (x.bas < y.bas ? 1 : -1))[0]?.b;
}
