import { yuzdeDegisim } from "../../../alan/mali/sorguPano";

/** The data shaping of the Mali › Özet chart: the year so far by month, in kuruş. Pure, so it can be tested without a screen. */
export interface AyGirdisi {
  ay: string;
  tahsilat: { TRY?: number };
  masraf: number;
  /** The same days one year earlier (`ayaGore`'s `onceki`). */
  onceki?: { tahsilat: { TRY?: number }; masraf: number };
}

export interface YilAyi {
  /** `YYYY-AA` */
  ay: string;
  tahsilat: number;
  masraf: number;
  /** Nothing in either bar: drawn as a hairline, not as emptiness. */
  bos: boolean;
  /** The month of "today": full colour (the others a little lighter). */
  simdiki: boolean;
  /** Last year's tahsilat of the same month; null when last year had none (nothing is drawn, not a zero). */
  onceki: number | null;
  /** Whole percent against `onceki`; null with no last year. */
  degisim: number | null;
}

/** January up to the month of `simdi` (a `YYYY-AA-GG` day); a month with no row is a zero month; a month that has not begun is not in the list. */
export function yilinAylari(satirlar: readonly AyGirdisi[], simdi: string): YilAyi[] {
  const yil = simdi.slice(0, 4);
  const son = Number(simdi.slice(5, 7));
  const harita = new Map(satirlar.map((s) => [s.ay, s]));
  return Array.from({ length: son }, (_, i) => {
    const ay = `${yil}-${String(i + 1).padStart(2, "0")}`;
    const s = harita.get(ay);
    const tahsilat = s?.tahsilat.TRY ?? 0;
    const masraf = s?.masraf ?? 0;
    const o = s?.onceki?.tahsilat.TRY ?? 0;
    return { ay, tahsilat, masraf, bos: tahsilat === 0 && masraf === 0, simdiki: i + 1 === son, onceki: o > 0 ? o : null, degisim: o > 0 ? yuzdeDegisim(tahsilat, o) : null };
  });
}

const ondalik = (n: number): string => String(Math.round(n * 10) / 10).replace(".", ",");

/** "1,2 Mn", "850 B", "500": the label on the grid (kuruş in, lira out). */
export function kisaTutar(kurus: number): string {
  const l = kurus / 100;
  if (l >= 1_000_000) return `${ondalik(l / 1_000_000)} Mn`;
  if (l >= 1_000) return `${ondalik(l / 1_000)} B`;
  return ondalik(l);
}

/** Three grid lines: a round top at or above the biggest bar (1, 2, 2.5, 5 or 10 times a power of ten), half of it, zero. */
export function izgaraDegerleri(enBuyuk: number): [number, number, number] {
  const l = Math.max(enBuyuk, 1) / 100;
  const us = 10 ** Math.floor(Math.log10(l));
  const ust = ([1, 2, 2.5, 5, 10].map((k) => k * us).find((v) => v >= l) ?? 10 * us) * 100;
  const ust2 = enBuyuk <= 0 ? 100000 : ust;
  return [ust2, ust2 / 2, 0];
}

export const yukseklikOrani = (deger: number, ust: number): number => (deger > 0 && ust > 0 ? Math.min(1, deger / ust) : 0);

/** This year so far against the same months of last year: the sums of the months drawn on both sides, and the change (null with nothing last year). */
export function yilBasiKarsilastirma(aylar: readonly YilAyi[]): { bu: number; onceki: number; yuzde: number | null } {
  const bu = aylar.reduce((t, a) => t + a.tahsilat, 0);
  const onceki = aylar.reduce((t, a) => t + (a.onceki ?? 0), 0);
  return { bu, onceki, yuzde: yuzdeDegisim(bu, onceki) };
}
