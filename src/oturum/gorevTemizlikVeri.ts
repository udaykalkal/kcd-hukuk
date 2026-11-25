import { gorevTemizlikOnerileri, type GorevOnerisi } from "../alan/kayit";
import type { Magaza } from "./baglan";
import { kayitDeposuKur } from "./kayitDepo";

/** The imported görev rows whose title carries a day or the "Drive incelemesi" tail, with the clean title each would get. Looking changes nothing. */
export function gorevTemizlikListesi(m: Magaza | null, bugun: string): GorevOnerisi[] {
  const d = m ? kayitDeposuKur(m, "", "") : null;
  return d?.ok ? gorevTemizlikOnerileri(d.deger, bugun) : [];
}
