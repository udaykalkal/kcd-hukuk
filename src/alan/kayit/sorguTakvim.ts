import { takvimSec, buroAdi, yazilabilirTakvimler, type TakvimTanimi, type TakvimTuru } from "../takvimOrtak";

/** Where a record of this kind would be written, in words for the form's muted line. */
export type TakvimHedefi = { yazilir: true; ad: string } | { yazilir: false };

const ROL: Record<TakvimTuru, string> = { durusma: "duruşma ve toplantı", toplanti: "duruşma ve toplantı", gorev: "görev", sure: "görev" };

export function takvimHedefi(t: TakvimTanimi | null | undefined, buro: string, tur: TakvimTuru): TakvimHedefi {
  if (!takvimSec(t, buro, tur)) return { yazilir: false };
  return { yazilir: true, ad: `${buroAdi(t, buro)} ${ROL[tur]} takvimi` };
}

/** The state of Google Calendar for Ayarlar: what the connection file binds and whether any of it may be written. */
export type TakvimBaglantisi = { durum: "yazilir" | "okunur"; ad: string } | { durum: "yok" };

export function takvimBaglantisi(t: TakvimTanimi | null | undefined): TakvimBaglantisi {
  if (!t) return { durum: "yok" };
  const bagli = Object.values(t.takvimler).some((c) => c.durusma || c.gorev);
  if (!bagli) return { durum: "yok" };
  return { durum: yazilabilirTakvimler(t).length > 0 ? "yazilir" : "okunur", ad: buroAdi(t, "") };
}

export type { TakvimTuru };
