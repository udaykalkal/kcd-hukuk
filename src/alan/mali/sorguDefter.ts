import { kayitAnahtari } from "../../cekirdek/kayit";
import type { DefterSatiri } from "../masraf/defter";
import { masrafKayitNolari } from "./sorgular";
import type { MaliGirdi, MaliSecenek } from "./tip";

/**
 * The "Masraf defteri" list narrowed the way the figures of the same screen are: by the period and by the büro and sorumlu filters
 * (the rows of `masrafDefteri` carry neither). With an open period and no filter the list is returned as it is.
 */
export function defteriSuz(defter: readonly DefterSatiri[], g: MaliGirdi, s: MaliSecenek): DefterSatiri[] {
  if (!s.bas && !s.bit && (s.buro ?? []).length === 0 && (s.sorumlu ?? []).length === 0 && !s.disi) return [...defter];
  const icinde = masrafKayitNolari(g, s);
  return defter.filter((x) => icinde.has(kayitAnahtari(x.kayitNo)));
}
