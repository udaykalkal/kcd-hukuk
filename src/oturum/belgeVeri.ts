import { belgeListesi, type BelgeSatiri } from "../alan/belge/liste";
import type { Magaza } from "./baglan";
import { depoKur } from "./komutlar";

export type { BelgeSatiri };

/** A draft that is only in this session's memory (no row yet). */
export interface BellekTaslagi {
  id: string;
  ad: string;
  dosyaNo: string;
}

/** The Belgeler list: every BELGE KAYITLARI row and the session's unsaved drafts. Null when the tab is not read. */
export function belgeGorunumu(m: Magaza, taslaklar: readonly BellekTaslagi[], kim: string, p: { arama: string; durum: string }): { satirlar: BelgeSatiri[]; sayi: number } | null {
  const d = depoKur(m);
  if (!d.ok || !d.deger.kayitTablolari.belge) return null;
  return belgeListesi(
    d.deger,
    taslaklar.map((t) => ({ taslakId: t.id, ad: t.ad, ...(t.dosyaNo ? { dosya: t.dosyaNo } : {}), kim, neZaman: "" })),
    { ...(p.arama ? { arama: p.arama } : {}), ...(p.durum ? { durum: p.durum } : {}) },
  );
}
