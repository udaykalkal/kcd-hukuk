import type { Rol } from "../../../oturum/asistanModeller";
import { anMetni } from "../../../cekirdek/tarih";
import type { AnahtarOzeti, AnahtarSaglik, AnahtarSaglikDurumu } from "../../../oturum/oturum";

export type SaglikDurumu = AnahtarSaglikDurumu;
export type Saglik = AnahtarSaglik;

/** What the relay last learned about a key (contract C-rol: `saglik`, kept by the page's parser), or null when it never tried or an older relay does not say. */
export const anahtarSagligi = (o: AnahtarOzeti): Saglik | null => o.saglik ?? null;

const SAGLIK_METNI: Record<SaglikDurumu, { ad: string; ton: "yaprak" | "kiremit" | "tas" }> = {
  calisiyor: { ad: "Çalışıyor", ton: "yaprak" },
  reddedildi: { ad: "Kabul edilmedi", ton: "kiremit" },
  limit_dolu: { ad: "Sınır doldu", ton: "kiremit" },
  ulasilamadi: { ad: "Ulaşılamadı", ton: "tas" },
};

/** The short word of the state and the time it was learned ("24.11.2026 14:30"); nothing known: "Henüz denenmedi". */
export function saglikMetni(s: Saglik | null): { ad: string; ton: "yaprak" | "kiremit" | "tas"; zaman: string } {
  if (!s) return { ad: "Henüz denenmedi", ton: "tas", zaman: "" };
  return { ...SAGLIK_METNI[s.durum], zaman: s.zaman ? anMetni(s.zaman) : "" };
}

/** The roles an office key serves: those with a candidate of the key's provider. */
export const hizmetRolleri = (o: Pick<AnahtarOzeti, "saglayici">, roller: readonly Rol[]): Rol[] => roller.filter((r) => r.adaylar.some((a) => a.saglayici === o.saglayici));

/**
 * The roles that cannot answer because their key was refused: some candidate's provider has an office key the provider
 * refused, and no candidate has a key that is not refused. A role with no key at all is a different matter and is not listed.
 */
export function reddedilenRoller(roller: readonly Rol[], ofis: readonly AnahtarOzeti[]): Rol[] {
  return roller.filter((r) => {
    const anahtarlar = ofis.filter((k) => r.adaylar.some((a) => a.saglayici === k.saglayici));
    if (anahtarlar.length === 0) return false;
    const red = (k: AnahtarOzeti) => anahtarSagligi(k)?.durum === "reddedildi";
    return anahtarlar.some(red) && anahtarlar.every(red);
  });
}
