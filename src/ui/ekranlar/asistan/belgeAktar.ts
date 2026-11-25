import type { SeciliBelge } from "../belge/BelgeSecici";

/**
 * "Asistan'a ver": the document a screen hands to the Asistan page. The Asistan takes it once when it opens and puts it
 * among its ticked documents, the same list the "Belge seç" window fills. In memory only; nothing is read or sent here.
 */
let bekleyen: SeciliBelge | null = null;

export function belgeAktar(b: SeciliBelge): void {
  bekleyen = b;
}

/** The handed-over document, once; null when there is none. */
export function aktarilanBelge(): SeciliBelge | null {
  const b = bekleyen;
  bekleyen = null;
  return b;
}
