// Only tests import this file: a minimal office store that holds a lawyers' confirmation map (the settings row `hukukiSatirOnayi`).
import type { DosyaDeposu } from "../../../alan/dosya/depo";

export const EVET = { kim: "AY", zaman: "2026-12-03T10:00:00.000Z" }; // yil-izinli: a fixed moment for tests of the lawyers' confirmations (only tests import this file)

/** A store with no stored confirmation, or with the given map of `id → { kim, zaman }`. */
export function onayDeposu(harita?: Record<string, unknown>): DosyaDeposu {
  const kayitlar = harita ? [{ kayitNo: "hukukiSatirOnayi", alanlar: { deger: { ham: JSON.stringify(harita) } } }] : [];
  return { baglantiTablolari: { ayar: { kayitlar } } } as unknown as DosyaDeposu;
}
