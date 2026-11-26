import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import type { Oturum, OturumDurumu } from "../../oturum/oturum";
import { denemeGizle } from "../../oturum/deneme";
import { BildirimSaglayici } from "./Bildirim";
import { RehberSaglayici } from "./RehberBaglami";

const Baglam = createContext<Oturum | null>(null);

/** The page builds one session and hands it down. Screens never build or call a plug. */
export function OturumSaglayici({ oturum, children }: { oturum: Oturum; children: ReactNode }) {
  useEffect(() => {
    void oturum.ac();
  }, [oturum]);
  return (
    <Baglam.Provider value={oturum}>
      <BildirimSaglayici><RehberSaglayici>{children}</RehberSaglayici></BildirimSaglayici>
    </Baglam.Provider>
  );
}

export interface OturumGorunumu extends OturumDurumu {
  /** The commands of the session: select the file, connect, choose the person. */
  islem: Oturum;
}

/** The only bridge from a screen to the session (docs/MIMARI.md §2). */
export function useOturum(): OturumGorunumu {
  const o = useContext(Baglam);
  if (!o) throw new Error("useOturum: OturumSaglayici yok");
  const d = useSyncExternalStore(o.abone, o.al, o.al);
  // the one place screens get their data through: test records are left out here (docs/PLAN.md U1)
  return { ...d, magaza: denemeGizle(d.magaza), islem: o };
}

/** Like `useOturum`, but null outside a session (a window shown on its own). */
export function useOturumOpsiyonel(): OturumGorunumu | null {
  const o = useContext(Baglam);
  const d = useSyncExternalStore(o ? o.abone : () => () => undefined, o ? o.al : () => null, o ? o.al : () => null);
  return o && d ? { ...d, magaza: denemeGizle(d.magaza), islem: o } : null;
}
