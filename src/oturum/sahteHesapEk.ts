/**
 * Made-up rows so the calculator screens can be looked at in the show layer (`?sahte=vitrin` only; the base office the tests and
 * journeys use is not touched). Fictional names only. "@-N" is N days from today (GG.AA.YYYY), like `sahteVitrinEk.ts`.
 *  - İ-0002 (icra): two expense-ledger rows (an icra masrafı, a tebligat gideri) and two debtor payments of different stages;
 *  - D-0007 (dava): one expense row (a harç); its tebligat row is T-0102 of `sahteVitrinEk.ts`; the saved calculation whose table
 *    period was replaced since is N-0103 on D-0001 of the same file (release 2.19), which serves.
 * A debtor payment is a note of the file whose type column carries `borclu-odeme|<json>` (`alan/dosya/sorguBorcluOdemesi.ts`).
 */
export type HesapEkKatmani = Record<string, Record<string, Record<string, string>[]>>;

const odeme = (gun: string, tutarKurus: number, evre: "once" | "sonra" | "satis", yer: "icra" | "haricen", not: string): string => `borclu-odeme|${JSON.stringify({ gun, tutar: tutarKurus, evre, yer, not })}`;

export const HESAP_EK: HesapEkKatmani = {
  masraf2026DefteriId0001: {
    "MASRAF DEFTERİ": [ // katman: baslik-degil
      { "KCD NO": "X-0101", "TARİH": "@-20", "MÜVEKKİL NO": "M-0007", "MÜVEKKİL": "Deneme Ltd", "NEVİ": "İcra masrafı", "AÇIKLAMA": "Takip masrafı, haciz harcı", "GELİR": "", "GİDER": "1.450,00", "TAHSİL EDİLECEK": "Müvekkil", "DOSYA NO": "İ-0002" }, // katman: baslik-degil
      { "KCD NO": "X-0102", "TARİH": "@-14", "MÜVEKKİL NO": "M-0007", "MÜVEKKİL": "Deneme Ltd", "NEVİ": "Tebligat gideri", "AÇIKLAMA": "Ödeme emri tebligatı", "GELİR": "", "GİDER": "385,00", "TAHSİL EDİLECEK": "Müvekkil", "DOSYA NO": "İ-0002" }, // katman: baslik-degil
      { "KCD NO": "X-0103", "TARİH": "@-5", "MÜVEKKİL NO": "M-0009", "MÜVEKKİL": "Nehir Lojistik Ltd", "NEVİ": "Harç", "AÇIKLAMA": "Peşin harç", "GELİR": "", "GİDER": "732,00", "TAHSİL EDİLECEK": "Müvekkil", "DOSYA NO": "D-0007" }, // katman: baslik-degil
    ],
  },
  uygulamaKayitlariId0001: {
    NOTLAR: [
      { "KCD NO": "N-0201", "TARİH": "@-12 10:05", "KİM": "AY", "KAYIT": "İ-0002", "NOT": "Borçlu ödemesi: 20.000,00 TL (icra dairesine, haciz öncesi)", "TÜR": odeme("2026-11-20", 2_000_000, "once", "icra", "Kısmi ödeme") }, // katman: baslik-degil
      { "KCD NO": "N-0202", "TARİH": "@-6 14:30", "KİM": "AY", "KAYIT": "İ-0002", "NOT": "Borçlu ödemesi: 35.000,00 TL (haricen, haciz sonrası)", "TÜR": odeme("2026-11-26", 3_500_000, "sonra", "haricen", "Havale ile haricen") }, // katman: baslik-degil
    ],
  },
};
