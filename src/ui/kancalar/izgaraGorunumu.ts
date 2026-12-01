import type { OfisFotografi, OfisIzgara } from "../../alan/dosya/sorgular";

const onbellek = new WeakMap<OfisFotografi, OfisIzgara>();

/**
 * The cached office picture as the row readers of `src/alan/kayit` and `src/alan/dosya` still take it (the retired numbers as
 * an array, not a Set). Built once per picture, so a screen that passes it on never makes a new object while the store is
 * the same. The alias `ofisIzgara` is gone from the screens and their tests; this is the one place that bridges until the readers take a Set.
 */
export function izgaraGorunumu(f: OfisFotografi | null): OfisIzgara | null {
  if (!f) return null;
  let g = onbellek.get(f);
  if (!g) {
    g = { ...f, emekli: [...f.emekli] };
    onbellek.set(f, g);
  }
  return g;
}
