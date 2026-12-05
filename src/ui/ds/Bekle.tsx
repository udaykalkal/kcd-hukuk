import { useEffect, useRef, useState, type ReactNode } from "react";

/*
 * The one waiting rule (2.33): quick things do not flicker, longer waits say what is happening. Nothing for the first
 * 0.3 s; what has been shown stays at least 0.4 s; after a second a wait that only reads offers "Vazgeç"; after two
 * seconds the grey placeholder also names its step in words.
 */
export const BEKLE_ONCE = 300;
export const BEKLE_EN_AZ = 400;
export const VAZGEC_SURESI = 1000;
export const ADIM_SURESI = 2000;

/** Whether a wait is to be shown now. */
export function useBekleGorunur(mesgul: boolean): boolean {
  const [gorunur, setGorunur] = useState(false);
  const gosterildi = useRef(0);
  useEffect(() => {
    if (mesgul === gorunur) return;
    const kalan = mesgul ? BEKLE_ONCE : Math.max(0, BEKLE_EN_AZ - (Date.now() - gosterildi.current));
    const t = setTimeout(() => {
      if (mesgul) gosterildi.current = Date.now();
      setGorunur(mesgul);
    }, kalan);
    return () => clearTimeout(t);
  }, [mesgul, gorunur]);
  // a wait that has lasted long enough ends in the same drawing that brings what was waited for
  return gorunur && (mesgul || Date.now() - gosterildi.current < BEKLE_EN_AZ);
}

/** True once a wait has lasted this long. */
export function useSureGecti(mesgul: boolean, sure: number): boolean {
  const [gecti, setGecti] = useState(false);
  useEffect(() => {
    if (!mesgul) return;
    const t = setTimeout(() => setGecti(true), sure);
    return () => {
      clearTimeout(t);
      setGecti(false);
    };
  }, [mesgul, sure]);
  return gecti && mesgul;
}

/**
 * The progress line of a wait: what is happening ("Belgeler okunuyor…"). Keep it mounted and say with `mesgul` whether the
 * wait is on, so a line that was shown does not flash away. "Vazgeç" is given only where something is being read: giving
 * up stops the screen from waiting; what the program already sent is not taken back.
 */
export function Bekle({ mesgul, metin, onVazgec, sinif }: { mesgul: boolean; metin: ReactNode; onVazgec?: (() => void) | undefined; sinif?: string | undefined }) {
  const gorunur = useBekleGorunur(mesgul);
  const uzadi = useSureGecti(mesgul, VAZGEC_SURESI);
  // a line that stays a moment after its wait keeps the words it had
  const son = useRef(metin);
  if (mesgul) son.current = metin;
  if (!gorunur) return null;
  return (
    <p role="status" className={sinif ?? "muted"}>
      {son.current}
      {onVazgec && uzadi ? (
        <>
          {" "}
          <button type="button" className="btn link sm" onClick={onVazgec}>Vazgeç</button>
        </>
      ) : null}
    </p>
  );
}

/** The line where it is mounted only while the wait lasts. */
export function BekleSatiri(p: { metin: ReactNode; onVazgec?: (() => void) | undefined; sinif?: string | undefined }) {
  return <Bekle mesgul {...p} />;
}
