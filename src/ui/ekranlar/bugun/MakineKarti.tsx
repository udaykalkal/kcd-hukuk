import { useEffect, useState, useSyncExternalStore } from "react";
import { DEGISIRKEN_MS, degisiyorMu, makineOku, uykuDinle, uykuOku, type UykuDurumu } from "../../../servis/ictihatUyku";

type Getir = Parameters<typeof makineOku>[0];
// the made-up office (sahte) has no relay: nothing is asked, the card stays hidden
const SAYFA_GETIR: Getir = import.meta.env.MODE === "sahte" ? () => Promise.reject(new Error("no network")) : (u, i) => fetch(u, i);

/** How often a visible page reads the machine's state (it only reads; a person's press changes it). */
export const MAKINE_YOKLAMA_MS = 60_000;
const SAAT_MS = 3_600_000;
/** After this long open the card says how long (approximate: counted from the first time this device saw it open). */
const UYARI_MS = 2 * SAAT_MS;
const ANAHTAR = "kcd2:makineAcikGordu";

const acikMi = (d: UykuDurumu): boolean => d === "hazir" || d === "baslatiliyor" || d === "isiniyor";

const oku = (): number | null => {
  try {
    const n = Number(localStorage.getItem(ANAHTAR));
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
};
const yaz = (n: number | null): void => {
  try {
    if (n === null) localStorage.removeItem(ANAHTAR);
    else localStorage.setItem(ANAHTAR, String(n));
  } catch {
    /* no storage: the length of time is simply not shown */
  }
};

/**
 * Bugün keeps no switch for the paid case-law machine (it lives in Hukuk › İçtihat and in Ayarlar). It keeps only the one line that
 * protects the office from a bill it forgot: when the machine has stood open for more than two hours (counted from the first time
 * this device saw it open) the line says so and where to close it. Nothing else is drawn, and nothing here starts or stops it.
 * The state is read every 60 s while the page is visible (every 5 s while it is changing).
 */
export function MakineKarti({ getir = SAYFA_GETIR, saat = Date.now }: { getir?: Getir; saat?: () => number }) {
  const durum = useSyncExternalStore(uykuDinle, uykuOku, uykuOku);
  const [simdi, setSimdi] = useState(() => saat());
  const [ilk, setIlk] = useState<number | null>(() => oku());
  const degisiyor = degisiyorMu(durum);

  useEffect(() => {
    void makineOku(getir);
    const oku1 = () => {
      setSimdi(saat());
      if (document.visibilityState === "visible") void makineOku(getir);
    };
    const t = setInterval(oku1, degisiyor ? DEGISIRKEN_MS : MAKINE_YOKLAMA_MS);
    document.addEventListener("visibilitychange", oku1);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", oku1);
    };
  }, [getir, saat, degisiyor]);

  // the first time this device sees the machine open is kept; seeing it off or closing forgets it
  useEffect(() => {
    if (acikMi(durum)) {
      const var_ = oku();
      if (var_ === null) {
        const n = saat();
        yaz(n);
        setIlk(n);
      } else setIlk(var_);
    } else if (durum === "kapali" || durum === "kapaniyor") {
      yaz(null);
      setIlk(null);
    }
  }, [durum, saat]);

  const saatSayisi = acikMi(durum) && ilk !== null && simdi - ilk > UYARI_MS ? Math.floor((simdi - ilk) / SAAT_MS) : 0;
  if (saatSayisi === 0) return null;
  return (
    <p className="mkk" role="status">
      İçtihat makinesi yaklaşık {saatSayisi} saattir açık; açık kaldığı sürece ücretlendirilir. <a className="link" href="#hukuk?s=ictihat">Hukuk › İçtihat</a> sayfasından kapatılır.
    </p>
  );
}
