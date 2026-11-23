import type { AlanBaslik } from "./baslik";

/** One archive layout, shared by every SİLİNENLER tab that still has these seven headings. */
export const SILINEN_ALAN: readonly AlanBaslik[] = [
  { alan: "tarih", basliklar: ["SİLİNME TARİHİ"] },
  { alan: "silen", basliklar: ["SİLEN"] },
  { alan: "neden", basliklar: ["NEDEN"] },
  { alan: "kaynakSekme", basliklar: ["KAYNAK SEKME"] },
  { alan: "kaynakSatir", basliklar: ["KAYNAK SATIR"] },
  { alan: "kayit", basliklar: ["KCD NO"] },
  { alan: "ozet", basliklar: ["ÖZET"] },
];
