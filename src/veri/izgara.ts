import type { HataKodu } from "../cekirdek/hata";
import type { SheetsPlug } from "../google/sheets";

/** Grows a tab that has too few rows for the rows about to be written (new records go after the last numbered row). */
export async function satirYeterli(sheets: SheetsPlug, dosya: string, d: readonly { tab: { sekmeId: number }; satir: number }[]): Promise<HataKodu | null> {
  const b = await sheets.bilgi(dosya);
  if (!b.ok) return b.kod;
  const istek: object[] = [];
  const gerek = new Map<number, number>();
  for (const e of d) gerek.set(e.tab.sekmeId, Math.max(gerek.get(e.tab.sekmeId) ?? 0, e.satir));
  for (const [id, satir] of gerek) {
    const t = b.deger.sekmeler.find((x) => x.sekmeId === id);
    if (t && satir > t.satir) istek.push({ appendDimension: { sheetId: id, dimension: "ROWS", length: satir - t.satir + 50 } }); // katman: baslik-degil
  }
  if (istek.length === 0) return null;
  const y = await sheets.duzenle(dosya, istek);
  return y.ok ? null : y.kod;
}
