import { useEffect } from "react";
import { ictihatUyan, NABIZ_MS } from "../../servis/ictihatUyku";

/**
 * One timer for the whole app: while a person is signed in and the page is visible, tell the relay once at once and then
 * every five minutes that someone is working (it wakes the case-law machine). Hidden page: the timer stops; visible again: it resumes.
 */
const SAYFA_GETIR: Parameters<typeof ictihatUyan>[0] = (u, i) => fetch(u, i);

export function useIctihatNabzi(acik: boolean, getir: Parameters<typeof ictihatUyan>[0] = SAYFA_GETIR): void {
  useEffect(() => {
    if (!acik) return;
    let saat: ReturnType<typeof setInterval> | null = null;
    const vur = () => void ictihatUyan(getir);
    const durdur = () => {
      if (saat !== null) clearInterval(saat);
      saat = null;
    };
    const degisti = () => {
      if (document.visibilityState !== "visible") return durdur();
      if (saat !== null) return;
      vur();
      saat = setInterval(vur, NABIZ_MS);
    };
    degisti();
    document.addEventListener("visibilitychange", degisti);
    return () => {
      durdur();
      document.removeEventListener("visibilitychange", degisti);
    };
  }, [acik, getir]);
}
