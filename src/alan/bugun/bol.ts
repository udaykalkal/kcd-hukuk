import { durusmaZamani } from "../takvim/zaman";
import type { Satir } from "./sorgular";

/** True for a hearing row of `gun` (today) that waits for its result: no result entered and its hour plus an hour has passed. */
export function sonucBekliyorMu(x: Satir, gun: string, simdi: Date): boolean {
  if (x.tur !== "durusma" && x.tur !== "arabuluculuk") return false;
  if (x.tur === "arabuluculuk" && x.kayitNo.toUpperCase().startsWith("G-")) return false;
  return x.sonucGirilmeli === true && durusmaZamani({ tarih: gun, ...(x.saat ? { saat: x.saat } : {}), sonuclu: false }, simdi) === "sonuc_bekleniyor";
}

/** Today's rows split: "Sonuç bekleniyor" (hours passed, no result) and "Sırada" (the rest, order kept). Pure. */
export function bugunuBol(satirlar: readonly Satir[], gun: string, simdi: Date): { bekleyen: Satir[]; sirada: Satir[] } {
  const bekleyen: Satir[] = [];
  const sirada: Satir[] = [];
  for (const x of satirlar) (sonucBekliyorMu(x, gun, simdi) ? bekleyen : sirada).push(x);
  return { bekleyen, sirada };
}
