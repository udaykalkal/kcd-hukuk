/** The card each official table sits in on Hukuk › Resmî tablolar. */
export const TABLO_GRUPLARI = ["Faiz ve endeksler", "Ücret tarifeleri", "Vergi, harç ve SGK", "Çalışma", "Diğer", "Tatiller"] as const;
export type TabloGrubu = (typeof TABLO_GRUPLARI)[number];

const GRUP_ADLARI: Record<Exclude<TabloGrubu, "Diğer">, ReadonlySet<string>> = {
  "Faiz ve endeksler": new Set(["yasal-faiz", "ticari-avans", "ttk-1530", "tufe", "yi-ufe", "tufe-ortalama", "tufe-yillik", "ufe-yillik", "kamu-mevduat-faizi"]),
  "Ücret tarifeleri": new Set(["aaut", "arabuluculuk", "bilirkisi", "gider-avansi", "aaut-dilim", "aaut-maktu", "arabuluculuk-dilim", "tanik-ucreti"]),
  "Vergi, harç ve SGK": new Set(["harclar", "icra-harclari", "gelir-vergisi", "gelir-vergisi-ucret-disi", "veraset-tarifesi", "tapu-harci", "deger-artis-istisna", "sgk-parametreleri", "damga-vergisi", "gecikme-zammi", "gecikme-zammi-donem"]),
  "Çalışma": new Set(["asgari-ucret", "kidem-tavani"]),
  "Tatiller": new Set(["adli-tatil", "resmi-tatil"]),
};

/** The group of a table, by its name (`ad`); a table nobody listed lands in "Diğer". */
export function tabloGrubu(ad: string): TabloGrubu {
  for (const [grup, adlar] of Object.entries(GRUP_ADLARI)) if (adlar.has(ad)) return grup as TabloGrubu;
  return "Diğer";
}

/**
 * The two flat tariff tables (AAÜT, arabuluculuk): no calculation or form reads them any more (the dated tariff tables
 * replaced them), so the administrator's list does not offer them. Their stored data stays untouched in the connection file.
 */
export const LISTEDE_GIZLI: ReadonlySet<string> = new Set(["aaut", "arabuluculuk"]);
