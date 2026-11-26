import { useEffect, useSyncExternalStore, useState } from "react";
import { Kapsul, Pencere } from "../../ds";
import { DEGISIRKEN_MS, DURUM_MS, degisiyorMu, makineAc, makineKapat, makineOku, uykuDinle, uykuOku, type UykuDurumu } from "../../../servis/ictihatUyku";

const SAYFA_GETIR: Parameters<typeof makineOku>[0] = (u, i) => fetch(u, i);

/** The machine's state in the words of the screen. */
const METIN: Record<UykuDurumu, { yazi: string; ton: "yaprak" | "gul" | "tas" }> = {
  bilinmiyor: { yazi: "Durum okunuyor…", ton: "tas" },
  kapali: { yazi: "Kapalı", ton: "tas" },
  kapaniyor: { yazi: "Kapanıyor…", ton: "tas" },
  baslatiliyor: { yazi: "Açılıyor…", ton: "gul" },
  isiniyor: { yazi: "Açılıyor…", ton: "gul" },
  hazir: { yazi: "Hazır", ton: "yaprak" },
};

/** Reads the machine's real state every ~20 s while a screen that needs it is open, every 5 s while it is changing. Starts nothing. */
export function useMakineYoklama(getir: Parameters<typeof makineOku>[0] = SAYFA_GETIR, acik = true): UykuDurumu {
  const durum = useSyncExternalStore(uykuDinle, uykuOku, uykuOku);
  const degisiyor = degisiyorMu(durum);
  useEffect(() => {
    if (!acik) return;
    void makineOku(getir);
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void makineOku(getir);
    }, degisiyor ? DEGISIRKEN_MS : DURUM_MS);
    return () => clearInterval(t);
  }, [getir, acik, degisiyor]);
  return durum;
}

/** The one switch of the İçtihat screen: the state (dot and words) and one button, Aç or Kapat. Nothing else starts or stops the machine. */
export function MakineDugmesi({ getir = SAYFA_GETIR, yalnizDurum = false }: { getir?: Parameters<typeof makineOku>[0]; /** The state without the switch, for a person who may not press it. */ yalnizDurum?: boolean }) {
  const durum = useSyncExternalStore(uykuDinle, uykuOku, uykuOku);
  const [soruyor, setSoruyor] = useState(false);
  const [isliyor, setIsliyor] = useState(false);
  const m = METIN[durum];
  const dugme = durum === "kapali" ? "Aç" : durum === "hazir" ? "Kapat" : null;
  const basildi = async (f: typeof makineAc) => {
    setIsliyor(true);
    await f(getir);
    setIsliyor(false);
  };
  return (
    <span className="mk-kok">
      <span className="mk-durum" role="status" aria-label="İçtihat makinesi">
        <Kapsul ton={m.ton}><span className="dot mk-nokta" aria-hidden="true" />{m.yazi}</Kapsul>
        {durum === "hazir" || durum === "baslatiliyor" || durum === "isiniyor" ? <span className="small muted mk-not">Açık kaldığı sürece ücretlendirilir.</span> : null}
      </span>
      {yalnizDurum ? null : dugme ? (
        <button type="button" className={durum === "kapali" ? "btn primary sm" : "btn ghost sm"} disabled={isliyor} onClick={() => (durum === "kapali" ? void basildi(makineAc) : setSoruyor(true))}>{dugme}</button>
      ) : (
        <button type="button" className="btn ghost sm" disabled>{durum === "bilinmiyor" ? "Aç" : "Bekleyin"}</button>
      )}
      {soruyor ? (
        <Pencere
          baslik="İçtihat makinesi kapatılsın mı?"
          boyut="S"
          onKapat={() => setSoruyor(false)}
          alt={
            <div className="btn-row">
              <button type="button" className="btn primary" onClick={() => { setSoruyor(false); void basildi(makineKapat); }}>Kapat</button>
              <button type="button" className="btn ghost" onClick={() => setSoruyor(false)}>Vazgeç</button>
            </div>
          }
        >
          <p>Kapalıyken arama yapılamaz.</p>
        </Pencere>
      ) : null}
    </span>
  );
}
