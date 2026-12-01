import { haftaGunu } from "./takvim";

/**
 * Holiday list kept in code (K-180).
 * Complete years (fixed national days + Ramazan and Kurban Bayramı days + arife half-days): 2025, 2026, 2027, 2028, 2029, 2030.
 * Every day of a bayram is listed, weekend days included (as for 2026 and 2027); the weekend move itself is done by the
 * süre calculator (it steps to the next open day), so no extra rule is needed here.
 * Sources: Diyanet religious-days calendar and Resmî Gazete for 2025-2027; 2028-2030 were checked against the official Diyanet
 * religious-days tables (26.11.2026), which agree with the legal_check_holiday tool. 2030: Ramazan Bayramı 4-6 Feb (arefe 3 Feb),
 * Kurban Bayramı 13-16 Apr (arefe 12 Apr), confirmed by Diyanet.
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

// 2030: Ramazan and Kurban Bayramı confirmed by Diyanet (see header).
const Y2030 = [
  ...gunler(2030, SABIT),
  "2030-02-04", "2030-02-05", "2030-02-06", // Ramazan Bayramı
  "2030-04-13", "2030-04-14", "2030-04-15", "2030-04-16", // Kurban Bayramı
];
const ARIFE_2030 = ["2030-02-03", "2030-04-12", "2030-10-28"];

export const TATIL_VERISI: TatilVerisi = {
  tamYillar: [2025, 2026, 2027, 2028, 2029, 2030],
  tatiller: [...Y2025, ...gunler(2026, Y2026), ...gunler(2027, Y2027), ...Y2028, ...Y2029, ...Y2030],
  arifeler: [...ARIFE_2025, ...gunler(2026, ARIFE_2026), ...gunler(2027, ARIFE_2027), ...ARIFE_2028, ...ARIFE_2029, ...ARIFE_2030],
};

/**
 * A year after the last complete one: only the fixed national days are known (law 2429; the bayram days move every year and are
 * NOT guessed: the calculator warns `tatil_yili_eksik`). Years before the first complete year are left as they were.
 */
function sabitGunMu(iso: string, veri: TatilVerisi, gunler: readonly string[]): boolean {
  const yil = Number(iso.slice(0, 4));
  return yil > Math.max(...veri.tamYillar) && gunler.includes(iso.slice(5));
}

export function tatilMi(iso: string, veri: TatilVerisi): boolean {
  return veri.tatiller.includes(iso) || sabitGunMu(iso, veri, SABIT);
}

/** 28 October, the half day before Cumhuriyet Bayramı, is fixed too. */
export function arifeMi(iso: string, veri: TatilVerisi): boolean {
  return veri.arifeler.includes(iso) || sabitGunMu(iso, veri, ["10-28"]);
}

/** Saturday, Sunday, or a full holiday. An arife stays a working day (it ends at 13:00). */
export function kapali(iso: string, veri: TatilVerisi): boolean {
  const h = haftaGunu(iso);
  return h === 0 || h === 6 || tatilMi(iso, veri);
}

/** Sunday or a holiday. Saturday counts (4857 m. 21/6). */
export function kapaliIsGunu(iso: string, veri: TatilVerisi): boolean {
  return haftaGunu(iso) === 0 || tatilMi(iso, veri);
}
