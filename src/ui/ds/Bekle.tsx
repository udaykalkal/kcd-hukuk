import { useEffect, useState } from "react";

/** A wait longer than this offers to be given up (docs/PLAN.md 5.13: every wait over a second says what is happening and can be cancelled). */
export const VAZGEC_SURESI = 1000;

/**
 * The progress line of a wait: what is happening ("Belgeler okunuyor…"), and after a second "Vazgeç". Giving up stops the
 * screen from waiting; what the program already sent is not taken back. Mount it while the wait lasts.
 */
export function BekleSatiri({ metin, onVazgec, sinif }: { metin: string; onVazgec?: (() => void) | undefined; sinif?: string | undefined }) {
  const [uzadi, setUzadi] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setUzadi(true), VAZGEC_SURESI);
    return () => clearTimeout(t);
  }, []);
  return (
    <p role="status" className={sinif ?? "muted"}>
      {metin}
      {onVazgec && uzadi ? (
        <>
          {" "}
          <button type="button" className="btn link sm" onClick={onVazgec}>Vazgeç</button>
        </>
      ) : null}
    </p>
  );
}
