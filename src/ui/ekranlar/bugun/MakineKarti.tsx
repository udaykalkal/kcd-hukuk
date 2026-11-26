import { useEffect, useState, useSyncExternalStore } from "react";
import { Pencere } from "../../ds";
import { DEGISIRKEN_MS, degisiyorMu, makineAc, makineKapat, makineOku, uykuDinle, uykuOku, type UykuDurumu } from "../../../servis/ictihatUyku";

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

const SATIR: Record<UykuDurumu, { yazi: string; ton: "yaprak" | "gul" | "tas" }> = {
  bilinmiyor: { yazi: "", ton: "tas" },
  kapali: { yazi: "Kapalı", ton: "tas" },
  kapaniyor: { yazi: "Kapanıyor…", ton: "tas" },
  baslatiliyor: { yazi: "Açılıyor · ücretlendirilir", ton: "gul" },
  isiniyor: { yazi: "Açılıyor · ücretlendirilir", ton: "gul" },
  hazir: { yazi: "Açık · ücretlendirilir", ton: "yaprak" },
};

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
 * A quiet line at the top of Bugün: is the paid case-law machine on? Everyone sees it and can press Aç; only the yönetici sees
 * Kapat (the relay enforces it too). Hidden until the relay has answered, so an office without the machine never sees it.
 * The state is read every 60 s while the page is visible (every 5 s while it is changing).
 */
export function MakineKarti({ yonetici, getir = SAYFA_GETIR, saat = Date.now }: { yonetici: boolean; getir?: Getir; saat?: () => number }) {
  const durum = useSyncExternalStore(uykuDinle, uykuOku, uykuOku);
  const [soruyor, setSoruyor] = useState(false);
  const [isliyor, setIsliyor] = useState(false);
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

  if (durum === "bilinmiyor") return null;
  const m = SATIR[durum];
  const saatSayisi = acikMi(durum) && ilk !== null && simdi - ilk > UYARI_MS ? Math.floor((simdi - ilk) / SAAT_MS) : 0;
  const bas = async (f: typeof makineAc) => {
    setIsliyor(true);
    await f(getir);
    setIsliyor(false);
  };
  return (
    <div className="mkk" role="status">
      <span className={`dot mkk-nokta t-${m.ton}`} aria-hidden="true" />
      <span className="mkk-yazi">İçtihat makinesi: {m.yazi}</span>
      {saatSayisi > 0 ? <span className="mkk-sure">Açık kalma süresi: yaklaşık {saatSayisi} sa</span> : null}
      {durum === "kapali" ? (
        <button type="button" className="btn primary sm" disabled={isliyor} onClick={() => void bas(makineAc)}>Aç</button>
      ) : durum === "hazir" && yonetici ? (
        <button type="button" className="btn ghost sm" disabled={isliyor} onClick={() => setSoruyor(true)}>Kapat</button>
      ) : null}
      {soruyor ? (
        <Pencere
          baslik="İçtihat makinesi kapatılsın mı?"
          boyut="S"
          onKapat={() => setSoruyor(false)}
          alt={
            <div className="btn-row">
              <button type="button" className="btn primary" onClick={() => { setSoruyor(false); void bas(makineKapat); }}>Kapat</button>
              <button type="button" className="btn ghost" onClick={() => setSoruyor(false)}>Vazgeç</button>
            </div>
          }
        >
          <p>Kapalıyken arama yapılamaz.</p>
        </Pencere>
      ) : null}
    </div>
  );
}
