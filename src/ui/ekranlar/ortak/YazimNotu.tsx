import { BIRAKILDI_ADI, yazimOnizle, type YazimTuru } from "../../../servis/yazim";
import { useOturumOpsiyonel } from "../../kancalar";

/**
 * Under a field: how the typed value will be stored, when that differs from what was typed ("Şöyle kaydedilecek: …"),
 * or the question of the writing rules in the warn tone. It never blocks the save; the command's own checks do.
 */
export function YazimNotu({ tur, alan, deger, dosyaTuru, mevcut }: { tur: YazimTuru; alan: string; deger: string; dosyaTuru?: string; /** The value the cell holds now (an edit form): an untouched value is not rewritten, so nothing is said about it. */ mevcut?: string }) {
  const o = useOturumOpsiyonel();
  if (mevcut !== undefined && deger.trim() === mevcut.trim()) return null;
  const r = yazimOnizle(o?.magaza ?? null, tur, alan, deger, dosyaTuru);
  if (!r) return null;
  if (r.birakildi) return <p role="status" className="small yazim-soru">Olduğu gibi kaydedilecek: {BIRAKILDI_ADI[r.birakildi] ?? r.birakildi}.</p>;
  if (r.soru) return <p role="status" className="small yazim-soru">{r.soru}</p>;
  if (!r.degisti) return null;
  return <p role="status" className="small muted yazim-not">Şöyle kaydedilecek: {r.deger}</p>;
}
