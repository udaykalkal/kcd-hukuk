import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useOturum } from "../../kancalar";

interface Inceleme { gruplar:string[]; not:string }
const Incelemeler = createContext<Inceleme[]>([]);

/** Reads the office's saved review decisions. This route never polls an external source. */
export function KuralIncelemeleri({children}:{children:ReactNode}) {
  const { kimlikli } = useOturum();
  const [reviews,setReviews] = useState<Inceleme[]>([]);
  useEffect(() => {
    if (!kimlikli) { setReviews([]); return; }
    let latest = 0;
    async function refresh() {
      const request = ++latest;
      try {
        // the made-up office has no relay: it has no open reviews either (the page asks nothing a relay would answer 404)
        const response = import.meta.env.MODE === "sahte" ? { ok: true, json: async () => ({ incelemeler: [] }) } : await fetch("/aktarici/oran/kural-durumu");
        if (!response.ok) return;
        const data = await response.json();
        if (latest === request && Array.isArray(data.incelemeler)) setReviews(data.incelemeler);
      } catch { /* Keep the last known review while disconnected. */ }
    }
    void refresh();
    window.addEventListener("kcd-kural-incelemesi",refresh);
    return () => { latest++; window.removeEventListener("kcd-kural-incelemesi",refresh); };
  },[kimlikli]);
  return <Incelemeler.Provider value={reviews}>{children}</Incelemeler.Provider>;
}

export function useKuralNotu(grup:string) {
  return useContext(Incelemeler).filter(r => !r.gruplar.length || r.gruplar.includes(grup))
    .map(r => "Bu alandaki hesap yöntemi incelemede · "+r.not).join("\n");
}
