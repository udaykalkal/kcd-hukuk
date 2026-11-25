import { useSyncExternalStore } from "react";

/**
 * The run of the Eşleşmemiş pop-up (a long tie, "Hepsini doğrula") lives here and not in the pop-up: closing the window does not stop
 * it, the button's badge keeps counting down as the rows are tied, a person who opens the window again sees the progress and the
 * undo, and closing the browser tab mid-run asks first (Kabuk).
 */
export interface EslesmemisCalisma {
  /** A run is going: how many rows are done of how many. */
  calisan: { yapilan: number; toplam: number } | null;
  /** The last finished run: its parts (for the undo) and what it said. */
  son: { komutlar: string[]; satir: number; mesaj: string } | null;
  /** A plain notice (nothing to undo). */
  bilgi: string;
  /** "Durdur" was pressed: the run stops after the part in hand. */
  durdurIstendi: boolean;
}

const BOS: EslesmemisCalisma = { calisan: null, son: null, bilgi: "", durdurIstendi: false };
let durum: EslesmemisCalisma = BOS;
const aboneler = new Set<() => void>();

export const calismaOku = (): EslesmemisCalisma => durum;
export function calismaYaz(k: Partial<EslesmemisCalisma>): void {
  durum = { ...durum, ...k };
  for (const f of aboneler) f();
}
/** For tests: a fresh start. */
export const calismaSifirla = (): void => calismaYaz({ ...BOS });
const dinle = (f: () => void): (() => void) => {
  aboneler.add(f);
  return () => void aboneler.delete(f);
};

export const useEslesmemisCalisma = (): EslesmemisCalisma => useSyncExternalStore(dinle, calismaOku, calismaOku);
/** A run is going (the badge of the button and the warning on closing the tab). */
export const useEslesmemisCalisiyor = (): boolean => useSyncExternalStore(dinle, () => durum.calisan !== null, () => false);
