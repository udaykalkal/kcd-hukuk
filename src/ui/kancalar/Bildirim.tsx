import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { KomutYaniti } from "../../oturum/komutKos";

/** The last answer of a command or of "Geri al", kept for the one place that shows it. */
export interface Bildirim {
  komutId: string;
  ad: string;
  yaniti: KomutYaniti;
  /** True when this is the answer of "Geri al" itself. */
  geri: boolean;
}

interface BildirimBaglami {
  son: Bildirim | null;
  koy(b: Bildirim): void;
  kapat(): void;
}

const Baglam = createContext<BildirimBaglami | null>(null);

export function BildirimSaglayici({ children }: { children: ReactNode }) {
  const [son, setSon] = useState<Bildirim | null>(null);
  const deger = useMemo<BildirimBaglami>(() => ({ son, koy: setSon, kapat: () => setSon(null) }), [son]);
  return <Baglam.Provider value={deger}>{children}</Baglam.Provider>;
}

export function useBildirim(): BildirimBaglami {
  const b = useContext(Baglam);
  if (!b) throw new Error("useBildirim: OturumSaglayici yok");
  return b;
}
