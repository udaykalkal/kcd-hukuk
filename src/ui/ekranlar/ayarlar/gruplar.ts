import type { IkonAd } from "../../app/Ikon";
import type { ListeTon } from "../../ds";
import { sayfaOku, type AyarSayfa } from "./tercih";

export interface AyarGrubu {
  id: AyarSayfa;
  ad: string;
  /** One short line under the name: what the page holds. */
  alt: string;
  ikon: IkonAd;
  /** The colour of the small icon tile in the list (macOS System Settings). */
  ton: ListeTon;
}

/** The four pages of Ayarlar, in the order of the list. Everyone sees all four; a yönetici's cards are marked and hidden from others. */
export const AYAR_GRUPLARI: readonly AyarGrubu[] = [
  { id: "ben", ad: "Ben", alt: "Profil, görünüm, çıkış", ikon: "user", ton: "tas" },
  { id: "ofis", ad: "Ofis", alt: "Ekip, klasörler, takvim", ikon: "users", ton: "yaprak" },
  { id: "asistan", ad: "Asistan ve İçtihat", alt: "Model, anahtarlar, kararlar", ikon: "spark", ton: "gul" },
  { id: "veri", ad: "Veri ve bakım", alt: "Yedek, durum, araçlar", ikon: "table", ton: "kum" },
];

/** The page written in an address, `#ayarlar?g=veri`; an old id (`buro`) is read as the page that holds its cards now. */
export function grupOku(hash: string): AyarSayfa | null {
  return sayfaOku(new URLSearchParams(hash.split("?")[1] ?? "").get("g"));
}

export const grupAdresi = (g: AyarSayfa): string => `#ayarlar?g=${g}`;
