/** The relay's photo move (`POST /aktarici/foto/tasi`, administrator only, contract of 19-S-05). Asking with `{}` only counts; `{ "tasi": true }` moves. */
export type Getir = (url: string, init?: RequestInit) => Promise<Response>;

export interface FotoSayisi {
  /** Photos still stored inside the team table. */
  bulunan: number;
  /** Cells the relay could not read as a picture. */
  gecersiz: number;
}
export interface FotoTasima {
  tasinan: number;
  atlanan: number;
  hatalar: number;
}

const YOL = "/aktarici/foto/tasi";
const sayi = (x: unknown): number => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0);

async function sor(getir: Getir, govde: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  try {
    const y = await getir(YOL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(govde) }); // katman: baslik-degil
    if (!y.ok) return null;
    const j: unknown = await y.json();
    return typeof j === "object" && j !== null && (j as { ok?: unknown }).ok === true ? (j as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** How many photos wait. Changes nothing. Null when the relay does not answer (not an administrator, no connection, an older relay). */
export async function fotoSay(getir: Getir): Promise<FotoSayisi | null> {
  const j = await sor(getir, {});
  return j ? { bulunan: sayi(j.bulunan), gecersiz: sayi(j.gecersiz) } : null;
}

/** Moves them, one row at a time at the relay. Only called after the administrator confirmed the count. */
export async function fotoTasi(getir: Getir): Promise<FotoTasima | null> {
  const j = await sor(getir, { tasi: true });
  return j ? { tasinan: sayi(j.tasinan), atlanan: sayi(j.atlanan), hatalar: Array.isArray(j.hatalar) ? j.hatalar.length : 0 } : null;
}
