import type { DosyaTur } from "../../../alan/dosya/sorgular";

/** A hearing within this many days asks for its preparation. */
export const DURUSMA_ESIGI = 3;

/** The one thing the file's primary button does. `yeni` is the plain "+ Yeni" menu. */
export type AkilliEylem =
  | { tur: "sonuc"; etiket: string; kayit: string }
  | { tur: "hazirlik"; etiket: string }
  | { tur: "devam"; etiket: string }
  | { tur: "yeni"; etiket: string };

export interface AkilliGirdi {
  tur: DosyaTur;
  /** The file's status cell and its real step. */
  durum: string;
  asama: string;
  /** Mediation: the date of the final minutes ("Son tutanak"), empty while it runs. */
  sonTutanak: string;
  /** The hearing whose hour has passed with no result, when there is one. */
  bekleyen: { kayit: string } | undefined;
  /** Days to the nearest hearing still ahead (0 = today); null when there is none. */
  durusmaGunu: number | null;
}

const YENI: AkilliEylem = { tur: "yeni", etiket: "+ Yeni" };

/** Folded for comparison: lower case, no Turkish marks. */
const katla = (s: string): string => s.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/ı/g, "i");

/** A mediation that ended without agreement: the final minutes are written, or the step says so. */
const anlasilamadi = (g: Pick<AkilliGirdi, "sonTutanak" | "asama">): boolean => g.sonTutanak.trim() !== "" || /anla(s|ş)(ı|i)?lamad|anla(s|ş)amad|anla(s|ş)ma sa(g|ğ)lanamad/.test(katla(g.asama));

/**
 * The fixed rules of the file page's primary button (no model decides): a hearing awaiting its result; a hearing within three days
 * (its preparation, a dava only: that is where the tab is); a decided file or a mediation that ended without agreement (the
 * follow-on file); otherwise "+ Yeni". The first rule that holds wins. A paper is never offered here: it is asked for in the Asistan.
 */
export function akilliEylem(g: AkilliGirdi): AkilliEylem {
  if (g.bekleyen) return { tur: "sonuc", etiket: "Duruşma sonucu gir", kayit: g.bekleyen.kayit };
  if (g.tur === "dava" && g.durusmaGunu !== null && g.durusmaGunu <= DURUSMA_ESIGI) return { tur: "hazirlik", etiket: "Duruşma hazırlığı" };
  const karar = (g.tur === "dava" || g.tur === "icra") && katla(g.durum) === katla("Karara çıktı");
  if (karar || (g.tur === "arabuluculuk" && anlasilamadi(g))) return { tur: "devam", etiket: "Devam dosyası aç" };
  return YENI;
}

/**
 * The same choice for one row of Bugün or Takvim, next to its "⋯": a hearing within three days offers its preparation. Nothing
 * (null) when the row has no such action; a hearing awaiting its result keeps its own button.
 */
export function satirEylemi(g: { tur: "sure" | "durusma"; dosyaTur?: DosyaTur | undefined; kalanGun: number; kapali?: boolean; bekliyor?: boolean; sonuclu?: boolean }): AkilliEylem | null {
  if (g.kapali || g.tur !== "durusma" || g.bekliyor || g.sonuclu || g.dosyaTur !== "dava" || g.kalanGun < 0 || g.kalanGun > DURUSMA_ESIGI) return null;
  return { tur: "hazirlik", etiket: "Duruşma hazırlığı" };
}
