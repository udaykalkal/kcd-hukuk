import { useEffect, useState } from "react";
import { hataMetni } from "../../cekirdek/hata";
import { bekleyenListesi, bekleyenMetni, type BekleyenEylem } from "../../oturum/bekleyen";
import { useOturum } from "./OturumBaglami";

/**
 * The waiting list for a screen (K-039…K-043): each item with its reason in plain Turkish and the actions that fit it
 * (only this person's items on this device can be acted on), and the action itself. Giving up asks twice.
 */
export function useBekleyen(simdi: () => number) {
  const o = useOturum();
  const [onay, setOnay] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState("");
  const [, tik] = useState(0);
  const beklemeVar = o.bekleyen.some((x) => x.sonraki !== null);
  // a wait counts down on screen and "Yeniden dene" appears when it is due, without a click or a reload
  useEffect(() => {
    if (!beklemeVar) return;
    const t = setInterval(() => tik((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [beklemeVar]);
  const satirlar = bekleyenListesi(o.bekleyen, o.profil?.kisa ?? "", o.cihaz, simdi());

  async function eylem(e: BekleyenEylem, id: string): Promise<void> {
    setMesaj("");
    if (e === "simdiYaz") await o.islem.bekleyenDene();
    else if (e === "yenidenDene") await o.islem.bekleyenDene(id);
    else if (e === "benimkiniYaz") {
      const y = await o.islem.benimkiniYaz(id);
      if ("kod" in y) setMesaj(hataMetni(y.kod));
    } else if (e === "tablodakiniKoru") {
      const r = await o.islem.tablodakiniKoru(id);
      if (r) setMesaj(hataMetni(r.kod));
    } else if (onay !== id) setOnay(id);
    else {
      setOnay(null);
      const r = await o.islem.bekleyenVazgec([id], true);
      if (r) setMesaj(hataMetni(r.kod));
    }
  }

  return {
    satirlar,
    sayi: o.bekleyen.length,
    kalici: o.bekleyenKalici,
    mesaj,
    /** The item that waits for the second click of "Vazgeç". */
    onay,
    eylem,
    kopya: () => bekleyenMetni(o.bekleyen, simdi()),
  };
}
