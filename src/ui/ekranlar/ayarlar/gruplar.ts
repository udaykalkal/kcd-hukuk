import type { IkonAd } from "../../app/Ikon";
import { EYLEM_IKONU } from "../../ikonHaritasi";
import { sayfaOku, type AyarSayfa } from "./tercih";

export interface AyarGrubu {
  id: AyarSayfa;
  ad: string;
  /** One short line under the name: what the group holds. */
  alt: string;
  ikon: IkonAd;
  /** Shown only to a yönetici. */
  yonetici?: boolean;
}

/** The groups of Ayarlar, in the order of the list. */
export const AYAR_GRUPLARI: readonly AyarGrubu[] = [
  { id: "ben", ad: "Ben", alt: "Profil, tema, çıkış", ikon: "user" },
  { id: "buro", ad: "Büro ve ekip", alt: "Bürolar ve ekip", ikon: "users" },
  { id: "asistan", ad: "Asistan ve anahtarlar", alt: "Model, efor, anahtarlar", ikon: "spark" },
  { id: "takvim", ad: "Takvim ve Drive", alt: "Klasörler ve takvim", ikon: "calendar" },
  { id: "veri", ad: "Veri", alt: "Bağlantı ve durum", ikon: "table" },
  { id: "yonetim", ad: "Yönetim", alt: "Düzeltme, aktarım, denetim", ikon: EYLEM_IKONU.ayarlar, yonetici: true },
];

/** The group written in an address, `#ayarlar?g=veri`; an old id (`baglanti`) is read as its new group. */
export function grupOku(hash: string): AyarSayfa | null {
  return sayfaOku(new URLSearchParams(hash.split("?")[1] ?? "").get("g"));
}

export const grupAdresi = (g: AyarSayfa): string => `#ayarlar?g=${g}`;
