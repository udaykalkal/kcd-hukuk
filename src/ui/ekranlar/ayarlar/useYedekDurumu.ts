import { useCallback, useEffect, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { YedekDurumu, YedekKapisi } from "../../../oturum/yedekTipleri";

export interface YedekHali {
  /** Null where the host has no backups, or for a person who may not see them. */
  kapi: YedekKapisi | null;
  durum: YedekDurumu | null;
  /** Why the status could not be read; "" when it could. */
  hata: string;
  yenile: () => Promise<void>;
}

/** The backup status, read once when the page opens and again after every action. Shared by the cards of Veri ve bakım. */
export function useYedekDurumu(kapi: YedekKapisi | null): YedekHali {
  const [durum, setDurum] = useState<YedekDurumu | null>(null);
  const [hata, setHata] = useState("");
  const yenile = useCallback(async () => {
    if (!kapi) return;
    const s = await kapi.durum();
    if (s.ok) {
      setDurum(s.deger);
      setHata("");
    } else setHata(hataMetni(s.kod, s.p));
  }, [kapi]);
  useEffect(() => {
    void yenile();
  }, [yenile]);
  return { kapi, durum, hata, yenile };
}
