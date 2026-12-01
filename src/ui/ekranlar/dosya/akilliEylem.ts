import { turlerDosyaIcin } from "../../../alan/belge/sorgular";
import type { DosyaTur } from "../../../alan/dosya/sorgular";

/** An open deadline within this many days (or already past) asks for its paper. */
export const SURE_ESIGI = 7;
/** A hearing within this many days asks for its preparation. */
export const DURUSMA_ESIGI = 3;

/** The one thing the file's primary button does. `yeni` is the plain "+ Yeni" menu. */
export type AkilliEylem =
  | { tur: "sonuc"; etiket: string; kayit: string }
  | { tur: "belge"; etiket: string; belgeTuru: string }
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
  /** The file's open deadlines; `kalanGun` is negative once overdue. */
  sureler: readonly { baslik: string; kalanGun: number; karsi: boolean }[];
  /** Days to the nearest hearing still ahead (0 = today); null when there is none. */
  durusmaGunu: number | null;
}

const YENI: AkilliEylem = { tur: "yeni", etiket: "+ Yeni" };

/** Folded for comparison: lower case, no Turkish marks. */
const katla = (s: string): string => s.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/ı/g, "i");

/** The words of a deadline's name that point at a kind of paper (the same words the new-document window ranks by). */
const SURE_SOZLERI = ["bilirkisi", "istinaf", "temyiz", "cevap", "itiraz", "ihtar", "beyan"] as const;

/** The kind of paper a deadline asks for, from its name; undefined when the name points at none. */
function sureBelgesi(tur: DosyaTur, baslik: string): string | undefined {
  const s = katla(baslik);
  const sozcuk = SURE_SOZLERI.find((x) => s.includes(x));
  if (!sozcuk) return undefined;
  return turlerDosyaIcin(tur, { acikSure: baslik }).find((t) => katla(t.ad).includes(sozcuk))?.ad;
}

const belgeEylemi = (ad: string): AkilliEylem => ({ tur: "belge", etiket: `${ad} aç`, belgeTuru: ad });

/** A mediation that ended without agreement: the final minutes are written, or the step says so. */
const anlasilamadi = (g: Pick<AkilliGirdi, "sonTutanak" | "asama">): boolean => g.sonTutanak.trim() !== "" || /anla(s|ş)(ı|i)?lamad|anla(s|ş)amad|anla(s|ş)ma sa(g|ğ)lanamad/.test(katla(g.asama));

/**
 * The fixed rules of the file page's primary button (no model decides): a hearing awaiting its result; an open deadline within
 * seven days (its paper); a hearing within three days (its preparation, a dava only: that is where the tab is); a decided file or
 * a mediation that ended without agreement (the follow-on file); otherwise "+ Yeni". The first rule that holds wins.
 */
export function akilliEylem(g: AkilliGirdi): AkilliEylem {
  if (g.bekleyen) return { tur: "sonuc", etiket: "Duruşma sonucu gir", kayit: g.bekleyen.kayit };
  const yakin = g.sureler.filter((s) => !s.karsi && s.kalanGun <= SURE_ESIGI).sort((a, b) => a.kalanGun - b.kalanGun);
  for (const s of yakin) {
    const belge = sureBelgesi(g.tur, s.baslik);
    if (belge) return belgeEylemi(belge);
  }
  if (g.tur === "dava" && g.durusmaGunu !== null && g.durusmaGunu <= DURUSMA_ESIGI) return { tur: "hazirlik", etiket: "Duruşma hazırlığı" };
  const karar = (g.tur === "dava" || g.tur === "icra") && katla(g.durum) === katla("Karara çıktı");
  if (karar || (g.tur === "arabuluculuk" && anlasilamadi(g))) return { tur: "devam", etiket: "Devam dosyası aç" };
  return YENI;
}

/**
 * The same choice for one row of Bugün or Takvim, next to its "⋯": a deadline within seven days offers its paper, a hearing within
 * three days its preparation. Nothing (null) when the row has no such action; a hearing awaiting its result keeps its own button.
 */
export function satirEylemi(g: { tur: "sure" | "durusma"; dosyaTur?: DosyaTur | undefined; baslik?: string; kalanGun: number; karsi?: boolean; kapali?: boolean; bekliyor?: boolean; sonuclu?: boolean }): AkilliEylem | null {
  if (g.kapali) return null;
  if (g.tur === "sure") {
    if (g.karsi || g.kalanGun > SURE_ESIGI || !g.dosyaTur) return null;
    const belge = sureBelgesi(g.dosyaTur, g.baslik ?? "");
    return belge ? belgeEylemi(belge) : null;
  }
  if (g.bekliyor || g.sonuclu || g.dosyaTur !== "dava" || g.kalanGun < 0 || g.kalanGun > DURUSMA_ESIGI) return null;
  return { tur: "hazirlik", etiket: "Duruşma hazırlığı" };
}
