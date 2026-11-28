import { useEffect, useState } from "react";
import { kilitDakikasi } from "./kilitSuresi";

const ARA = 20_000;

/**
 * The screen lock (publish 2.4): after the chosen minutes with no key, click, touch or scroll, the page is covered and the
 * session is signed out, so client records are neither shown nor reachable until the person signs in again. The time is
 * compared with the clock, so a computer that slept locks as soon as it wakes.
 */
export function EkranKilidi({ cik }: { cik: () => void }) {
  const [kilitli, setKilitli] = useState(false);
  useEffect(() => {
    let son = Date.now();
    let bitti = false;
    const bak = () => {
      const d = kilitDakikasi();
      if (bitti || d === 0 || Date.now() - son < d * 60_000) return;
      bitti = true;
      setKilitli(true);
      cik();
    };
    const dokun = () => {
      // the first touch after a long pause must not wipe the pause
      bak();
      son = Date.now();
    };
    const olaylar = ["pointerdown", "keydown", "wheel", "touchstart", "pointermove"] as const;
    for (const o of olaylar) window.addEventListener(o, dokun, { capture: true, passive: true });
    document.addEventListener("visibilitychange", bak);
    const t = setInterval(bak, ARA);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", bak);
      for (const o of olaylar) window.removeEventListener(o, dokun, { capture: true });
    };
  }, [cik]);
  return kilitli ? (
    <div className="kilit-ortu" role="alert">
      <p>Uzun süre kullanılmadığı için ekran kilitlendi. Giriş sayfası açılıyor…</p>
    </div>
  ) : null;
}
