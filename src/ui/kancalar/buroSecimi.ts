import { useMemo, useSyncExternalStore } from "react";
import type { BuroDisi, BuroDurumu } from "../../alan/buro/sorgular";
import { kayitAnahtari } from "../../cekirdek/kayit";
import { acikBurolar, buroDisi, buroDurumu, buroHucreleri, type BuroSecenegi } from "../../oturum/buroVeri";
import { useOturumOpsiyonel } from "./OturumBaglami";

/** The büro chosen on this computer. Every screen reads it here; it hides nothing when the office has one büro. */
const ANAHTAR = "kcd2:buro";
const OLAY = "kcd2:buro-degisti";
let bellek = "";

const oku = (): string => {
  try {
    return localStorage.getItem(ANAHTAR) ?? "";
  } catch {
    return bellek;
  }
};

export function buroSec(kod: string): void {
  bellek = kod;
  try {
    if (kod) localStorage.setItem(ANAHTAR, kod);
    else localStorage.removeItem(ANAHTAR);
  } catch {
    /* the choice then lasts until the page is closed */
  }
  window.dispatchEvent(new Event(OLAY));
}

const dinle = (f: () => void): (() => void) => {
  window.addEventListener(OLAY, f);
  window.addEventListener("storage", f);
  return () => {
    window.removeEventListener(OLAY, f);
    window.removeEventListener("storage", f);
  };
};

export interface BuroGorunumu {
  /** The büros one can work in; the switch shows with two or more. */
  acik: readonly BuroSecenegi[];
  coklu: boolean;
  durum: BuroDurumu;
  secili: BuroSecenegi | null;
  disi: BuroDisi;
  /** The büro cell of a dosya or a client; undefined when none has that number. */
  burosu: (tur: "dosya" | "muvekkil", no: string) => string | undefined;
}

export function useBuro(): BuroGorunumu {
  // a row is also drawn on its own (a printout): without a session there is no büro to mark
  const magaza = useOturumOpsiyonel()?.magaza ?? null;
  const ham = useSyncExternalStore(dinle, oku, () => "");
  return useMemo(() => {
    const acik = acikBurolar(magaza);
    const durum = buroDurumu(magaza, ham);
    const burosu = (tur: "dosya" | "muvekkil", no: string) => (magaza && no ? buroHucreleri(magaza)[tur].get(kayitAnahtari(no)) : undefined);
    return { acik, coklu: acik.length > 1, durum, secili: acik.find((b) => b.kod === durum.secili) ?? null, disi: buroDisi(magaza, durum), burosu };
  }, [magaza, ham]);
}
