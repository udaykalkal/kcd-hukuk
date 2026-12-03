import { ayAdi, gunAdi, gunNo } from "../../../alan/bugun/sorgular";

/** The small line above a page's title: "3 Aralık 2026 Perşembe" (Bugün and Asistan say the day the same way). */
export const tamTarih = (iso: string): string => `${gunNo(iso)} ${ayAdi(iso)} ${iso.slice(0, 4)} ${gunAdi(iso)}`;
