import type { Magaza } from "../oturum/baglan";
import { GECMIS_SINIRI, OFIS_ONAY_ANAHTARI, OFIS_ONAY_GECMIS_ANAHTARI, ONAY_GRUPLARI, eksikRakamlar, gecmisOku, onayHaritasi, onayKalemleri, onaylandiMi, sayilar, suz, type GecmisSatiri, type OnayHaritasi, type OnayKalemi } from "../alan/hesap/ofisOnay";
import type { TabloGorunumu } from "./resmiGirdi";

export { GECMIS_SINIRI, OFIS_ONAY_ANAHTARI, OFIS_ONAY_GECMIS_ANAHTARI, ONAY_GRUPLARI, eksikRakamlar, onayKalemleri, onaylandiMi, sayilar, suz };
export type { GecmisSatiri, OnayHaritasi, OnayKalemi };

/** What the office approved and the history of changes, as the AYARLAR sheet holds them now. */
export function ofisOnayOku(m: Magaza | null): { harita: OnayHaritasi; gecmis: GecmisSatiri[] } {
  const a = m?.baglanti?.ayarlar;
  return { harita: onayHaritasi(a?.[OFIS_ONAY_ANAHTARI]), gecmis: gecmisOku(a?.[OFIS_ONAY_GECMIS_ANAHTARI]) };
}

/** True when the Resmî tablolar table holds at least one entered figure. Not read (no connection) counts as no figure. */
export function rakamVarMi(gorunum: readonly TabloGorunumu[] | null, tablo: string): boolean {
  const t = gorunum?.find((x) => x.tanim.ad === tablo);
  return !!t && t.satirlar.length > 0;
}

/** The name of a person for the line "Onaylandı · kişi": the team's full name when the short name is known. */
export function kisiAdi(m: Magaza | null, kisa: string): string {
  return m?.baglanti?.ekip.find((e) => e.kisa === kisa)?.ad ?? kisa;
}
