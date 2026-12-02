import type { HesapReddi, HesapSonucu } from "../../alan/hesap/sonuc";
import ham from "./cetvelOrnekleri.json?raw";

/**
 * Real `HesapSonucu` values of the 74 calculators (the answers of `hesapSonucu` on the fixtures of `src/alan/hesap/altin/`, the
 * made-up tables, calculation day 23.11.2026), plus one refusal of each kind and a second scenario of `harc`. The component
 * tests and the component show page draw from them. They are a snapshot: regenerate when a golden changes (`docs` of the
 * lane's evidence file, "C-ds as built").
 */
export interface CetvelOrnegi {
  ekran: "MOD" | "GEN" | "HES";
  ad: string;
  grup: string;
  sonuc: HesapSonucu | HesapReddi;
}

export const CETVEL_ORNEKLERI = JSON.parse(ham) as Record<string, CetvelOrnegi>;

/** The 74 calculators' ids (the keys without a leading underscore), in catalogue order. */
export const CETVEL_KIMLIKLERI: string[] = Object.keys(CETVEL_ORNEKLERI).filter((k) => !k.startsWith("_"));

export function cetvelSonucu(id: string): HesapSonucu {
  const o = CETVEL_ORNEKLERI[id];
  if (!o || !o.sonuc.ok) throw new Error(`no result for ${id}`);
  return o.sonuc;
}
