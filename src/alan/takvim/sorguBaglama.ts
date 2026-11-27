import { baslikNorm } from "../../cekirdek/metin";

/** One data row of TAKVİMLER: which calendar a büro's records of a role go to, and whether the program writes there. */
export interface BaglamaSatiri {
  /** The row's number in the tab (the heading is row 1). */
  satir: number;
  buro: string;
  rol: "durusma" | "gorev";
  /** The calendar's id; empty when the row binds none. */
  takvim: string;
  yazma: boolean;
}

/** What the person chose for one row. */
export type BaglamaSecimi = Pick<BaglamaSatiri, "satir" | "takvim" | "yazma">;

export interface BaglamaPlani {
  /** Every row as it will be. */
  satirlar: BaglamaSatiri[];
  /** Rows of no office (a calendar attached only to be read) that lose their calendar because it was chosen elsewhere. */
  bosaltilan: BaglamaSatiri[];
  /** Calendars that will stand in no row: the screen cannot choose them again. */
  kaybolan: string[];
}

/** `satir`: a row that may not be chosen for · `takvim`: a calendar that is not bound · `ayni_takvim`: written and read only at once. */
export type BaglamaHatasi = "satir" | "takvim" | "ayni_takvim";

export const takvimRolu = (rol: string): BaglamaSatiri["rol"] => (baslikNorm(rol).toLowerCase().includes("gorev") ? "gorev" : "durusma");

/** The rows as the program binds them: a calendar by büro and role, and the ones it may not write. A row without an id binds nothing. */
export function takvimBaglamasi(satirlar: readonly Omit<BaglamaSatiri, "satir">[]): { takvimler: Record<string, { durusma?: string; gorev?: string }>; saltOkunur: string[] } {
  const takvimler: Record<string, { durusma?: string; gorev?: string }> = {};
  const saltOkunur = new Set<string>();
  for (const r of satirlar) {
    if (!r.takvim) continue;
    (takvimler[r.buro] ??= {})[r.rol] = r.takvim;
    // a calendar is written only when its row says so, whichever büro it belongs to
    if (!r.yazma) saltOkunur.add(r.takvim);
  }
  return { takvimler, saltOkunur: [...saltOkunur] };
}

/** The rows of the office's own büros: the ones a calendar is chosen for. */
export const duzenlenebilirSatirlar = (satirlar: readonly BaglamaSatiri[], burolar: readonly string[]): BaglamaSatiri[] => satirlar.filter((s) => burolar.some((b) => baslikNorm(b) === baslikNorm(s.buro)));

export function baglamaPlani(satirlar: readonly BaglamaSatiri[], secim: readonly BaglamaSecimi[], burolar: readonly string[]): { ok: true; plan: BaglamaPlani } | { ok: false; hata: BaglamaHatasi } {
  const duzen = new Set(duzenlenebilirSatirlar(satirlar, burolar).map((s) => s.satir));
  const bagli = new Set(satirlar.map((s) => s.takvim).filter(Boolean));
  if (new Set(secim.map((s) => s.satir)).size !== secim.length || secim.some((s) => !duzen.has(s.satir))) return { ok: false, hata: "satir" };
  if (secim.some((s) => s.takvim !== "" && !bagli.has(s.takvim))) return { ok: false, hata: "takvim" };
  const secilmis = satirlar.map((s) => {
    const y = secim.find((x) => x.satir === s.satir);
    return y ? { ...s, takvim: y.takvim, yazma: y.takvim !== "" && y.yazma } : { ...s };
  });
  const istenen = new Set(secilmis.filter((s) => duzen.has(s.satir) && s.takvim).map((s) => s.takvim));
  const bosaltilan = satirlar.filter((s) => !duzen.has(s.satir) && istenen.has(s.takvim));
  const sonra = secilmis.map((s) => (bosaltilan.some((b) => b.satir === s.satir) ? { ...s, takvim: "" } : s));
  if (sonra.some((a) => a.takvim && sonra.some((b) => b.takvim === a.takvim && b.yazma !== a.yazma))) return { ok: false, hata: "ayni_takvim" };
  const kalan = new Set(sonra.map((s) => s.takvim));
  return { ok: true, plan: { satirlar: sonra, bosaltilan, kaybolan: [...bagli].filter((id) => !kalan.has(id)) } };
}
