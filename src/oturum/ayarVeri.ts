import { buroEksikleri, buroKodlari, buroYerleri, type BuroYerleri } from "../alan/buro/sorgular";
import { baslikNorm } from "../cekirdek/metin";
import type { Magaza } from "./baglan";

export interface EkipSatiri {
  kisa: string;
  ad: string;
  rol: string;
  buro: string;
  eposta: string;
  aktif: boolean;
  /** The person has set their own photo (the picture itself is not carried here). */
  foto: boolean;
}

export interface BuroProfili {
  kod: string;
  ad: string;
  ana: boolean;
  tamAd: string;
  vekil: string;
  antet: string;
  logo: string;
  renk: string;
  /** Switched off: its records stay, it is not offered for new ones. */
  kapali: boolean;
  /** The program may write this büro's own Drive folders (the main büro's are ruled by their own rows). */
  klasorYazma: boolean;
  yerler: BuroYerleri;
  /** What still keeps it from working fully. */
  eksikler: string[];
}

const metin = (x: unknown): string => (typeof x === "string" ? x : "");

/** The team and the büro profiles as the Ayarlar page lists them, from the bound connection file. */
export function buroEkipGorunumu(m: Magaza): { ekip: EkipSatiri[]; burolar: BuroProfili[] } {
  const b = m.baglanti;
  if (!b) return { ekip: [], burolar: [] };
  return {
    ekip: b.ekip.map((e) => ({ kisa: e.kisa, ad: e.ad, rol: e.rol, buro: e.buro, eposta: e.eposta, aktif: e.aktif, foto: e.foto !== "" })),
    burolar: b.burolar.map((x) => {
      const p = b.ayarlar[`buroProfili.${x.kod}`];
      const o = p && typeof p === "object" && !Array.isArray(p) ? (p as Record<string, unknown>) : {};
      const calisan = b.ekip.filter((e) => e.aktif && buroKodlari(e.buro).some((k) => baslikNorm(k) === baslikNorm(x.kod))).length;
      return { kod: x.kod, ad: x.ad, ana: x.kod === b.anaBuro, tamAd: metin(o.tamAd), vekil: metin(o.vekil), antet: metin(o.antet), logo: metin(o.logo), renk: x.renk, kapali: x.kapali, klasorYazma: x.klasorYazma, yerler: buroYerleri(b, x.kod), eksikler: buroEksikleri(b, x.kod, calisan) };
    }),
  };
}
