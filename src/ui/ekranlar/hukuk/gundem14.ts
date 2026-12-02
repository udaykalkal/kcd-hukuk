import { useCallback, useEffect, useState } from "react";
import { gundemSirala } from "../../../alan/hukuk/sorgular";
import { bugun } from "../../../cekirdek/tarih";
import { sahteGazete14, sahteGazeteAcik } from "../../../oturum/sahteGazete";
import { gazeteGetir, type GazeteMadde } from "../../../servis/gazete";
import { ikiHaftaIcindeMi } from "./oranIstemci";

/** The day's titles that concern a law office, with the day. */
export interface GundemGunu {
  gun: string;
  maddeler: GazeteMadde[];
}

/** Today and the thirteen days before it, newest first. */
export function sonIkiHaftaGunleri(bugunIso: string): string[] {
  const t = Date.parse(`${bugunIso}T00:00:00Z`);
  return Array.from({ length: 14 }, (_, i) => new Date(t - i * 86400000).toISOString().slice(0, 10));
}

/**
 * The gündem's window (20-UB-09): only days of the last two weeks, newest first, only the titles that concern the office
 * (`gundemSirala`: court decisions and the practice areas), nothing older and nothing from the future, however the days came.
 */
export function gundemPenceresi(gunler: readonly { gun: string; maddeler: readonly GazeteMadde[] }[], bugunIso: string): GundemGunu[] {
  return gunler
    .filter((g) => ikiHaftaIcindeMi(g.gun, bugunIso))
    .map((g) => ({ gun: g.gun, maddeler: gundemSirala(g.maddeler).filter((x) => x.ilgili).map((x) => x.madde) }))
    .filter((g) => g.maddeler.length > 0)
    .sort((a, b) => b.gun.localeCompare(a.gun));
}

export interface Gundem14 {
  faz: "okunuyor" | "hazir" | "hata";
  metin: string;
  gunler: GundemGunu[];
  yenile: () => void;
}

/** Reads the fourteen issues (the same relay service as always, one day each) and keeps the window. */
export function useGundem14(simdi: Date): Gundem14 {
  const [durum, setDurum] = useState<{ faz: Gundem14["faz"]; metin: string; gunler: GundemGunu[] }>({ faz: "okunuyor", metin: "", gunler: [] });
  const [sayac, setSayac] = useState(0);
  const gunIso = bugun(simdi);
  useEffect(() => {
    let iptal = false;
    setDurum((d) => ({ ...d, faz: "okunuyor" }));
    const getir: typeof fetch = import.meta.env.MODE === "sahte" ? (sahteGazeteAcik(location.search) ? sahteGazete14(gunIso) : () => Promise.reject(new Error("no network"))) : fetch;
    void Promise.all(sonIkiHaftaGunleri(gunIso).map((g) => gazeteGetir(g, import.meta.env.DEV, getir))).then((sonuclar) => {
      if (iptal) return;
      const gunlukler = new Map<string, { gun: string; maddeler: GazeteMadde[] }>();
      for (const s of sonuclar) if (s.ok && !gunlukler.has(s.tarih)) gunlukler.set(s.tarih, { gun: s.tarih, maddeler: s.maddeler });
      const iyi = [...gunlukler.values()];
      const ilkHata = sonuclar.find((s) => !s.ok);
      if (iyi.length === 0 && ilkHata && !ilkHata.ok) setDurum({ faz: "hata", metin: ilkHata.metin, gunler: [] });
      else setDurum({ faz: "hazir", metin: "", gunler: gundemPenceresi(iyi, gunIso) });
    });
    return () => {
      iptal = true;
    };
  }, [gunIso, sayac]);
  const yenile = useCallback(() => setSayac((n) => n + 1), []);
  return { ...durum, yenile };
}

export const GUNDEM_BOS = "Son iki haftada büroyu ilgilendiren yayın yok";
