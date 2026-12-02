import { useEffect, useState, type FocusEvent } from "react";

/**
 * The one clock of every notice (release 2.21): a command's answer (`app/KomutBildirimi`) and a screen's own toast (`ds/Bildirim`)
 * leave by the same rules, so the lawyer meets one calm notice, not two.
 * - a passing notice leaves after `BILDIRIM_SURESI`;
 * - one that offers "Geri al" (or another action) stays `GERI_ALLI_BILDIRIM_SURESI`: undoing money is not decided in six seconds;
 * - a refusal, a conflict and a waiting notice stay until closed (`sureMs` null);
 * - the clock waits while the pointer or focus is on the notice, and a newer notice starts it again.
 */
export const BILDIRIM_SURESI = 6000;
export const GERI_ALLI_BILDIRIM_SURESI = 20000;

/** How long a notice stays: null = until closed. */
export function bildirimSuresi({ kalici, eylemli, sure }: { kalici: boolean; eylemli: boolean; sure?: number | undefined }): number | null {
  if (kalici) return null;
  return eylemli ? Math.max(sure ?? 0, GERI_ALLI_BILDIRIM_SURESI) : (sure ?? BILDIRIM_SURESI);
}

/** Runs the clock of a notice; returns the handlers that pause it while the pointer or focus is on the notice. */
export function useBildirimSaati(var_: boolean, sureMs: number | null, kapat: () => void, tetik: unknown) {
  const [durak, setDurak] = useState(false);
  useEffect(() => setDurak(false), [tetik]);
  useEffect(() => {
    if (!var_ || sureMs === null || durak) return undefined;
    const z = setTimeout(kapat, sureMs);
    return () => clearTimeout(z);
  }, [var_, sureMs, durak, kapat, tetik]);
  return {
    onMouseEnter: () => setDurak(true),
    onMouseLeave: () => setDurak(false),
    onFocus: () => setDurak(true),
    onBlur: (e: FocusEvent<HTMLElement>) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDurak(false); },
  };
}
