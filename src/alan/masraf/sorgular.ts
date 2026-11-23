import { MASRAF_DEFTER_ALAN } from "../../sema/masraf";
import { tabloOku } from "../../sema/oku";

export interface MasrafSatir {
  kayit: string;
  tarih: string;
  nevi: string;
  aciklama: string;
  tutar: string;
}

export type MasrafOkuma =
  | { durum: "okunmadi"; satirlar: [] }
  | { durum: "okundu"; satirlar: MasrafSatir[] }
  | { durum: "salt_okunur"; satirlar: [] };

/** The lawyer's line on Mali → Masraf. The live ledger is not the copy. */
export const MASRAF_EKRAN =
  "2026 masraf defteri yalnız okunur; tutar, kopyada hücre hâlâ aynıysa ekrandaki yazıyla kaydedilir.";

/** The add button opens only for a copy. The live ledger stays closed. */
export function masrafEkleAcik(kaynak: "kopya" | "canli" | undefined): boolean {
  return kaynak === "kopya";
}

/** Ledger rows already in the read. A missing grid was not read. The live ledger is not written. */
export function masrafSatirlari(grid: string[][] | undefined): MasrafOkuma {
  if (!grid || grid.length === 0) return { durum: "okunmadi", satirlar: [] };
  const baslik = grid[0] ?? [];
  const okunan = tabloOku(baslik, grid.slice(1), MASRAF_DEFTER_ALAN);
  if (!okunan.ok) return { durum: "salt_okunur", satirlar: [] };
  const satirlar = okunan.deger.satirlar.map((s) => ({
    kayit: s.kayit ?? "",
    tarih: s.tarih ?? "",
    nevi: s.nevi ?? "",
    aciklama: s.aciklama ?? "",
    tutar: (s.gider ?? "").trim() || (s.gelir ?? "").trim(),
  }));
  return { durum: "okundu", satirlar };
}
