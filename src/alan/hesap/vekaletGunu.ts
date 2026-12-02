import { trGun, type TabloOkuma } from "./ortak";
import type { HesapOkumaci } from "./tabloOkumaci";

/**
 * The day that decides the tariff of an icra vekâlet ücreti (decision D-3, release 2.20): the day the legal help is completed
 * (Avukatlık K. m.168/son; AAÜT m.21), not the takip day. The lawyer may write it on the form; blank means the calculation day.
 * (When lane K-a's `tarifeGunu` rule lands the integrator can make this call it; the answer has the same shape `{ gun, neden }`.)
 */
export interface TarifeGunu {
  /** ISO day. */
  gun: string;
  neden: string;
}

const DAYANAK = "Avukatlık K. m.168/son, AAÜT m.21";

export function vekaletTarifeGunu(tamam: string | null | undefined, hesapGunu: string): TarifeGunu {
  const t = (tamam ?? "").trim();
  return t ? { gun: t, neden: `hukuki yardımın tamamlandığı gün; ${DAYANAK}` } : { gun: hesapGunu, neden: `hesap günü, hukuki yardımın tamamlandığı gün yazılmadı; ${DAYANAK}` };
}

/** "Tarife günü: 23.11.2026 (hukuki yardımın tamamlandığı gün; …)" */
export const tarifeGunuMetni = (t: TarifeGunu): string => `Tarife günü: ${trGun(t.gun)} (${t.neden})`;

/**
 * The same reader asked for another day: every figure is read for `gun` through the one table reader (and recorded in its list of
 * readings). A reader that cannot be asked for a day (the old screens' reader) is returned unchanged.
 */
export function okumaGunlu(okuma: TabloOkuma, gun: string): TabloOkuma {
  const o = okuma as Partial<HesapOkumaci>;
  if (typeof o.oku !== "function" || o.gun === gun) return okuma;
  const oku = o.oku.bind(o);
  return {
    deger(tablo, ad) {
      const t = oku(tablo, gun, ad);
      return t && !t.sonrasi ? t.deger : undefined;
    },
    oranlar: (tablo) => okuma.oranlar(tablo),
    tarih: (tablo) => okuma.tarih(tablo),
  };
}
