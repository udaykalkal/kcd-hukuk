import { kapandiMi } from "../../sema/durumlar";
import { katla } from "../ortak";
import type { DosyaTuru } from "./depo";

/** The chain of each kind as the dosya page shows it (K-147): display words, never written to the sheet (Y-11). */
export const ZINCIR: Readonly<Record<DosyaTuru, readonly string[]>> = {
  dava: ["Hazırlık", "Dilekçeler", "Yargılama", "Karar", "Kanun yolu süresi", "İstinaf", "Temyiz", "Kesinleşti"],
  icra: ["Takip açıldı", "Tebliğ ve itiraz süresi", "Kesinleşti", "Haciz", "Satış", "Tahsil", "Kapandı"],
  sorusturma: ["Şikâyet", "İfade", "Delil", "KYOK veya İddianame", "İtiraz", "Kapandı"],
  arabuluculuk: ["Başvuru", "Toplantı", "Sonuç", "Son tutanak", "Kapandı"],
};

/** DURUM or AŞAMA word → the step of the chain it stands on. Only the words that name a step are here; the rest leave `simdiki` at -1. */
const ADIM: Readonly<Record<DosyaTuru, Readonly<Record<string, string>>>> = {
  dava: { KARARACIKTI: "Karar", ISTINAF: "İstinaf", YARGITAY: "Temyiz" },
  icra: { KARARACIKTI: "Kesinleşti", ISTINAF: "Kesinleşti", YARGITAY: "Kesinleşti" },
  sorusturma: { SIKAYETIHBAR: "Şikâyet", SIKAYET: "Şikâyet", IFADE: "İfade", BILIRKISIDELIL: "Delil", DELIL: "Delil", IDDIANAME: "KYOK veya İddianame", KYOK: "KYOK veya İddianame", ITIRAZ: "İtiraz" }, // katman: baslik-degil
  arabuluculuk: {},
};

const anahtar = (s: string): string => katla(s).replace(/[^A-Z]/g, "");

/** The display chain and where the dosya stands on it (-1: not told by the sheet). A closed dosya stands on "Kapandı" where the chain has it. */
export function durumSatiri(tur: DosyaTuru, durum: string, asama: string): { adimlar: string[]; simdiki: number; isaret: "Onay bekliyor" } {
  const adimlar = [...ZINCIR[tur]];
  const bul = (ad: string | undefined): number => (ad ? adimlar.findIndex((x) => katla(x) === katla(ad)) : -1);
  const harita = ADIM[tur];
  let simdiki = bul(harita[anahtar(tur === "sorusturma" ? asama : durum)]);
  if (kapandiMi(durum) && adimlar.includes("Kapandı")) simdiki = bul("Kapandı");
  return { adimlar, simdiki, isaret: "Onay bekliyor" };
}

export interface OlayOnerisi {
  baslik: string;
  kural: string;
  baslangic: string;
}

/** The clock an event starts: proposed, never written by the planner; it names its start and no day count (K-145, K-181). */
export function olayOnerileri(tur: DosyaTuru, olay: string): OlayOnerisi[] {
  if (tur === "dava" && olay === "karar") return [{ baslik: "Kanun yolu süresi (istinaf)", kural: "istinaf", baslangic: "gerekçeli karar tebliğinden başlar" }];
  if (tur === "dava" && olay === "istinaf") return [{ baslik: "Temyiz süresi", kural: "temyiz", baslangic: "istinaf kararının tebliğinden başlar" }];
  if (tur === "icra" && olay === "karar") return [{ baslik: "Kanun yolu süresi", kural: "kanun_yolu", baslangic: "kararın tebliğinden başlar" }];
  if (tur === "sorusturma" && olay === "kyok") return [{ baslik: "İtiraz süresi", kural: "itiraz", baslangic: "KYOK tebliğinden başlar" }];
  return [];
}
