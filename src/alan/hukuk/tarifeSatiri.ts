/**
 * Two years in one table (release 2.20, 20-K-04). The tariff tables that hold single values keep their undated row (the
 * fallback for every day before the first dated or yearly row of that name); a new year or a new tariff is a NEW row:
 *  - calendar-year tariffs: `<yıl> · <ad>` (e.g. `2027 · Genel KDV oranı`);
 *  - tariffs that start on their publication day: `<başlangıç> – <bitiş> · <ad>` (e.g. `2026-11-01 – 2027-10-31 · PTT tebligat ücreti`).
 * The relay writes the same two forms (`yeniSatirAdi` in `oranlar`/`resmiOran.mjs`).
 */
export const TARIFE_YILLIK: readonly string[] = [
  "harclar", "icra-harclari", "damga-vergisi", "veraset-tarifesi", "tapu-harci", "kdv-oranlari",
  "stopaj-oranlari", "deger-artis-istisna", "trafik-sigorta-limitleri", "sermaye-giderleri", "sinai-mulkiyet-ucretleri", "gecikme-zammi",
];
export const TARIFE_DONEMLI: readonly string[] = ["aaut-maktu", "aaut-dilim", "aaut", "arabuluculuk", "arabuluculuk-dilim", "gider-avansi", "tanik-ucreti", "sgk-parametreleri"];
/**
 * Tables that read BOTH row forms (release 2.22, R-4): the office's existing yearly rows (`2026 · SGK aylık prim tavanı`) stay as
 * they are, and a ceiling that changes in July is stored as a dated row (`2026-07-01 – 2026-12-31 · …`). Where a dated row and a
 * yearly row hold the same day, the dated (narrower) one answers.
 */
export const TARIFE_IKI_BICIMLI: readonly string[] = ["sgk-parametreleri"];
/** The 22 tables of the inventory (§C) that hold values by name: the two income-tax tables are yearly already. */
export const TARIFE_TABLOLARI: readonly string[] = [...TARIFE_YILLIK, "gelir-vergisi", "gelir-vergisi-ucret-disi", ...TARIFE_DONEMLI];

const YILLIK = /^(\d{4}) · (.+)$/;
const DONEMLI = /^(\d{4}-\d{2}-\d{2}) – (\d{4}-\d{2}-\d{2}) · (.+)$/;

export type TarifeSatiri = { ad: string; bas: string; bit: string };

/** The value name and the period of a row of a tariff table, or null for an undated row / a row of another kind. */
export function tarifeSatiriCoz(tablo: string, anahtar: string): TarifeSatiri | null {
  if (TARIFE_YILLIK.includes(tablo) || TARIFE_IKI_BICIMLI.includes(tablo)) {
    const m = YILLIK.exec(anahtar);
    if (m) return { ad: m[2] ?? "", bas: `${m[1]}-01-01`, bit: `${m[1]}-12-31` };
    if (!TARIFE_DONEMLI.includes(tablo)) return null;
  }
  if (TARIFE_DONEMLI.includes(tablo)) {
    const m = DONEMLI.exec(anahtar);
    return m && (m[1] ?? "") <= (m[2] ?? "") ? { ad: m[3] ?? "", bas: m[1] ?? "", bit: m[2] ?? "" } : null;
  }
  return null;
}

/** The key of a new yearly row / dated row. */
export const yillikSatirAdi = (yil: string, ad: string): string => `${yil} · ${ad}`;
export const donemliSatirAdi = (bas: string, bit: string, ad: string): string => `${bas} – ${bit} · ${ad}`;
