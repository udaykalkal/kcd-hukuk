import type { HataKodu } from "../cekirdek/hata";
import type { SheetsPlug } from "../google/sheets";

/**
 * Grows a tab that has too few rows or columns for the cells about to be written. New records go after the last
 * numbered row, and a retired row is copied whole into SİLİNENLER, which can be wider than the tab is.
 * `sutun` is the 0-based column of a cell.
 */
export async function izgaraYeterli(sheets: SheetsPlug, dosya: string, d: readonly { tab: { sekmeId: number }; satir: number; sutun: number }[]): Promise<HataKodu | null> {
  const b = await sheets.bilgi(dosya);
  if (!b.ok) return b.kod;
  const istek: object[] = [];
  const gerek = new Map<number, { satir: number; sutun: number }>();
  for (const e of d) {
    const o = gerek.get(e.tab.sekmeId) ?? { satir: 0, sutun: 0 };
    gerek.set(e.tab.sekmeId, { satir: Math.max(o.satir, e.satir), sutun: Math.max(o.sutun, e.sutun + 1) });
  }
  for (const [id, g] of gerek) {
    const t = b.deger.sekmeler.find((x) => x.sekmeId === id);
    if (!t) continue;
    if (g.satir > t.satir) istek.push({ appendDimension: { sheetId: id, dimension: "ROWS", length: g.satir - t.satir + 50 } }); // katman: baslik-degil
    if (g.sutun > t.sutun) istek.push({ appendDimension: { sheetId: id, dimension: "COLUMNS", length: g.sutun - t.sutun } }); // katman: baslik-degil
  }
  if (istek.length === 0) return null;
  const y = await sheets.duzenle(dosya, istek);
  return y.ok ? null : y.kod;
}
