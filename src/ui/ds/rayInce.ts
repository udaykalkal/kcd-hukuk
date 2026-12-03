import { useEffect, useSyncExternalStore } from "react";

/**
 * "Icons only side menu": a page that needs the width (the document editor) calls `useRayInce()` while it is open.
 * The shell then draws the side menu as the narrow icon column, whatever the lawyer chose with the collapse button;
 * when the page closes the menu returns to the width it had. Several pages may ask at once: the menu stays narrow
 * until the last one has gone.
 */
let istek = 0;
const dinleyen = new Set<() => void>();
const yay = () => dinleyen.forEach((f) => f());
const dinle = (f: () => void) => {
  dinleyen.add(f);
  return () => void dinleyen.delete(f);
};

/** A page asks for the icons-only side menu for as long as it is mounted (`acik` false: no ask). */
export function useRayInce(acik = true): void {
  useEffect(() => {
    if (!acik) return undefined;
    istek += 1;
    yay();
    return () => {
      istek -= 1;
      yay();
    };
  }, [acik]);
}

/** Read by the shell only: does any page ask for the narrow side menu? */
export function useRayInceIstegi(): boolean {
  return useSyncExternalStore(dinle, () => istek > 0, () => false);
}
