import { haftaGunu } from "./takvim";

/** Holiday list kept in code (K-180). 2026 and 2027 are complete; 2025 and 2028 are fixed national days only. */

export interface TatilVerisi {
  tamYillar: number[];
  tatiller: string[];
  arifeler: string[];
}

function gunler(yil: number, aylar: string[]): string[] {
  return aylar.map((g) => `${yil}-${g}`);
}

const SABIT = ["01-01", "04-23", "05-01", "05-19", "07-15", "08-30", "10-29"];
const ARIFE_SABIT = ["10-28"];

const Y2026 = [
  "01-01",
  "03-20",
  "03-21",
  "03-22",
  "04-23",
  "05-01",
  "05-19",
  "05-27",
  "05-28",
  "05-29",
  "05-30",
  "07-15",
  "08-30",
  "10-29",
];
const ARIFE_2026 = ["03-19", "05-26", "10-28"];

const Y2027 = [
  "01-01",
  "03-09",
  "03-10",
  "03-11",
  "04-23",
  "05-01",
  "05-16",
  "05-17",
  "05-18",
  "05-19",
  "07-15",
  "08-30",
  "10-29",
];
const ARIFE_2027 = ["03-08", "05-15", "10-28"];

export const TATIL_VERISI: TatilVerisi = {
  tamYillar: [2026, 2027],
  tatiller: [
    ...gunler(2025, SABIT),
    ...gunler(2026, Y2026),
    ...gunler(2027, Y2027),
    ...gunler(2028, SABIT),
  ],
  arifeler: [
    ...gunler(2025, ARIFE_SABIT),
    ...gunler(2026, ARIFE_2026),
    ...gunler(2027, ARIFE_2027),
    ...gunler(2028, ARIFE_SABIT),
  ],
};

export function tatilMi(iso: string, veri: TatilVerisi): boolean {
  return veri.tatiller.includes(iso);
}

export function arifeMi(iso: string, veri: TatilVerisi): boolean {
  return veri.arifeler.includes(iso);
}

/** Saturday, Sunday, or a full holiday. An arife stays a working day (it ends at 13:00). */
export function kapali(iso: string, veri: TatilVerisi): boolean {
  const h = haftaGunu(iso);
  return h === 0 || h === 6 || tatilMi(iso, veri);
}

/** Sunday or a holiday. Saturday counts (4857 m. 21/5). */
export function kapaliIsGunu(iso: string, veri: TatilVerisi): boolean {
  return haftaGunu(iso) === 0 || tatilMi(iso, veri);
}
