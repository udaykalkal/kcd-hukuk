import { haftaGunu } from "./takvim";

/**
 * Holiday list kept in code (K-180).
 * Complete years (fixed national days + Ramazan and Kurban Bayramı days + arife half-days): 2025, 2026, 2027, 2028, 2029.
 * Every day of a bayram is listed, weekend days included (as for 2026 and 2027); the weekend move itself is done by the
 * süre calculator (it steps to the next open day), so no extra rule is needed here.
 * Sources: Diyanet religious-days calendar and Resmî Gazete for 2025-2027; 2028-2029 and Ramazan 2030 were checked against
 * the legal_check_holiday tool (which agreed on every weekday) and the Diyanet Ramadan start date (5 Jan 2030).
 * UNCERTAIN: 2030 is NOT in tamYillar. Ramazan Bayramı 2030 (4-6 Feb) is confirmed, but Kurban Bayramı 2030 is only
 * calculated (10 Zilhicce = 13 Apr 2030, arife 12 Apr); the legal_check_holiday tool disagrees (it shows only 15 Apr arife and
 * 16 Apr). Replace with the official Diyanet / Resmî Gazete date when published, then add 2030 to tamYillar.
 * 2029: the Kurban arife (23 Apr) falls on 23 Nisan, which is already a full holiday.
 */

export interface TatilVerisi {
  tamYillar: number[];
  tatiller: string[];
  arifeler: string[];
}

function gunler(yil: number, aylar: string[]): string[] {
  return aylar.map((g) => `${yil}-${g}`);
}

const SABIT = ["01-01", "04-23", "05-01", "05-19", "07-15", "08-30", "10-29"];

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

const Y2025 = [
  ...gunler(2025, SABIT),
  "2025-03-30", "2025-03-31", "2025-04-01", // Ramazan Bayramı
  "2025-06-06", "2025-06-07", "2025-06-08", "2025-06-09", // Kurban Bayramı
];
const ARIFE_2025 = ["2025-03-29", "2025-06-05", "2025-10-28"];

const Y2028 = [
  ...gunler(2028, SABIT),
  "2028-02-26", "2028-02-27", "2028-02-28", // Ramazan Bayramı
  "2028-05-05", "2028-05-06", "2028-05-07", "2028-05-08", // Kurban Bayramı
];
const ARIFE_2028 = ["2028-02-25", "2028-05-04", "2028-10-28"];

const Y2029 = [
  ...gunler(2029, SABIT),
  "2029-02-14", "2029-02-15", "2029-02-16", // Ramazan Bayramı
  "2029-04-24", "2029-04-25", "2029-04-26", "2029-04-27", // Kurban Bayramı
];
const ARIFE_2029 = ["2029-02-13", "2029-10-28"]; // Kurban arife 23 Apr = 23 Nisan, already a full holiday

// 2030: UNCERTAIN Kurban dates (see header). Ramazan Bayramı confirmed.
const Y2030 = [
  ...gunler(2030, SABIT),
  "2030-02-04", "2030-02-05", "2030-02-06", // Ramazan Bayramı
  "2030-04-13", "2030-04-14", "2030-04-15", "2030-04-16", // Kurban Bayramı (UNCERTAIN)
];
const ARIFE_2030 = ["2030-02-03", "2030-04-12", "2030-10-28"];

export const TATIL_VERISI: TatilVerisi = {
  tamYillar: [2025, 2026, 2027, 2028, 2029],
  tatiller: [...Y2025, ...gunler(2026, Y2026), ...gunler(2027, Y2027), ...Y2028, ...Y2029, ...Y2030],
  arifeler: [...ARIFE_2025, ...gunler(2026, ARIFE_2026), ...gunler(2027, ARIFE_2027), ...ARIFE_2028, ...ARIFE_2029, ...ARIFE_2030],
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
