import { dosyaBul, metin, type DosyaTuru } from "../alan/dosya/depo";
import { turAktarimi } from "../alan/dosya/sorguTur";
import { SECILIR_DURUMLAR } from "../alan/dosya/sorguSecim";
import type { Magaza } from "./baglan";
import { depoKur } from "./komutlar";

/** What changing a file's kind would write into a note, worked out from the same cells the command reads. */
export function turOnizle(m: Magaza, no: string, hedef: DosyaTuru): { nota: { ad: string; deger: string }[]; notYok: boolean } {
  const d = depoKur(m);
  const b = d.ok ? dosyaBul(d.deger, no) : undefined;
  const tablo = d.ok ? d.deger.dosyalar[hedef] : undefined;
  if (!b || !tablo) return { nota: [], notYok: false };
  const satir = Object.fromEntries(Object.keys(b.kayit.alanlar).map((alan) => [alan, metin(b.kayit, alan)]));
  return { nota: turAktarimi(satir, b.tur, hedef, SECILIR_DURUMLAR[hedef], tablo.eksik).nota, notYok: tablo.eksik.has("not") };
}
