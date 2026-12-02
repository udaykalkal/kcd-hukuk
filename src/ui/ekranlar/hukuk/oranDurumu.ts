import { useCallback, useSyncExternalStore } from "react";
import type { OranGetir } from "../../../servis/resmiOran";
import { oranTamiDinle, oranTamiOku, oranTamiYaz } from "../../app/oranKontrol";
import { oranTamOku, type OranTam } from "./oranIstemci";

/**
 * 2.20.1: the screens' one copy of the relay's status (the store lives in `app/oranKontrol.ts`, beside the shell's daily check).
 * The card, the sheet and the capsules read it; `yukle` reads the relay again, `yaz` is for an answer a command already brought
 * back (a rejection, a decision), so every place that shows a proposal changes in the same moment.
 */
export function useOranTam(getir: OranGetir): { tam: OranTam | null; yukle: () => Promise<OranTam | null>; yaz: (t: OranTam | null) => void } {
  const tam = useSyncExternalStore(oranTamiDinle, oranTamiOku, oranTamiOku);
  const yukle = useCallback(async () => {
    const t = await oranTamOku(getir);
    oranTamiYaz(t);
    return t;
  }, [getir]);
  return { tam, yukle, yaz: oranTamiYaz };
}
