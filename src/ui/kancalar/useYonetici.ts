import { useEffect, useState } from "react";
import { useOturum } from "./OturumBaglami";

/** True once the key store says this person is a yönetici; false until it has answered and for everyone else. */
export function useYonetici(): boolean {
  const o = useOturum();
  const [yonetici, setYonetici] = useState(false);
  useEffect(() => {
    let canli = true;
    void o.islem.anahtarDurumu().then((s) => {
      if (canli) setYonetici(s.ok && s.deger.yonetici);
    });
    return () => {
      canli = false;
    };
    // read once when the screen opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return yonetici;
}
