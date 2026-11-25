import { takvimSec, buroAdi, type TakvimTanimi, type TakvimTuru } from "../takvimOrtak";

/** Where a record of this kind would be written, in words for the form's muted line. */
export type TakvimHedefi = { yazilir: true; ad: string } | { yazilir: false };

const ROL: Record<TakvimTuru, string> = { durusma: "duruşma ve toplantı", toplanti: "duruşma ve toplantı", gorev: "görev", sure: "görev" };

export function takvimHedefi(t: TakvimTanimi | null | undefined, buro: string, tur: TakvimTuru): TakvimHedefi {
  if (!takvimSec(t, buro, tur)) return { yazilir: false };
  return { yazilir: true, ad: `${buroAdi(t, buro)} ${ROL[tur]} takvimi` };
}

export type { TakvimTuru };
