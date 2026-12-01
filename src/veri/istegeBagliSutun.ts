import type { Deger } from "../cekirdek/kayit";
import { ICRA_ALAN, DAVA_ALAN } from "../sema/listeler";
import type { AlanBaslik } from "../sema/baslik";
import { kanonik } from "./hucre";
import type { Duzenleme } from "./duzenleme";
import type { SekmeAnlik, SekmeBaglami } from "./sekmeOku";

/**
 * The optional columns the program may add to a stored tab (docs/MIMARI.md §6): the first save that needs one adds its heading as
 * the NEW LAST column of that tab, in the same write. Anything not listed here that is missing still refuses with `sutun_yok`.
 */
const IZINLI: readonly { alanlar: readonly AlanBaslik[]; alan: string }[] = [
  { alanlar: DAVA_ALAN, alan: "sifat" },
  { alanlar: ICRA_ALAN, alan: "sifat" },
];

/** The schema field of an optional column of this tab, or nothing when the program may not add it. */
export function istegeBagli(sb: SekmeBaglami, alan: string): AlanBaslik | undefined {
  return IZINLI.some((i) => i.alanlar === sb.alanlar && i.alan === alan) ? sb.alanlar.find((a) => a.alan === alan) : undefined;
}

/**
 * Makes the optional column known to this read of the tab and returns the cell that writes its heading (null when the tab already
 * has the column). Nothing else moves: the heading goes right of the last heading, no other row is rewritten. The cell must still be
 * empty when the write is guarded, so a second person adding the same heading meets a conflict and then finds it present.
 */
export function sutunuAc(a: SekmeAnlik, alan: string): Duzenleme | null {
  const tanim = istegeBagli(a.sb, alan);
  if (!tanim || a.kolon.has(alan)) return null;
  const baslik: Deger[] = [...(a.grid[0] ?? [])];
  let son = baslik.length;
  while (son > 0 && String(baslik[son - 1] ?? "").trim() === "") son--;
  const metin = tanim.basliklar[0] ?? alan;
  baslik[son] = metin;
  a.grid[0] = baslik;
  a.kolon.set(alan, son);
  return { tab: a.sb, satir: a.sb.baslikSatiri, sutun: son, alan, tur: undefined, sonra: metin, beklenen: kanonik(undefined, metin), eski: "", kayitNo: "", kimlik: "sabit", yeni: true, ref: null, izgara: true };
}
