import { B } from "./basliklar";
import { anlik, kayitNo } from "./kural";
import { hucre, planKur, ref, reddet, yaz } from "./plan";
import { gorevOnerisi } from "./sorguTemizle";
import type { Adim, Hucre, KayitDeposu, PlanSonuc } from "./tipler";

export interface GorevleriDuzenleGirdi {
  komutId: string;
  /** The görev numbers whose title is cleaned. */
  gorevler: string[];
  /** Among them, the past hearings the lawyer also marked "Tamamlandı". */
  tamamla?: string[];
}

const TAMAM = "Tamamlandı";

/**
 * "İçe aktarılan görevleri düzenle": for each görev named, the title without the day, time and "(Drive incelemesi …)" tail; the day (and time)
 * moved to its own cell when that cell is empty; the removed text kept in NOT as "Önceki başlık: …". Each row is recomputed here from the
 * sheet, never taken from the screen. A row with nothing to change is skipped; no row is deleted.
 */
export function gorevleriDuzenle(store: KayitDeposu, girdi: GorevleriDuzenleGirdi, simdi: Date, kim: string): PlanSonuc {
  if (girdi.gorevler.length === 0) return reddet("kayit_yok");
  const an = anlik(simdi);
  const tamamla = new Set(girdi.tamamla ?? []);
  const adimlar: Adim[] = [];
  const kirli = [];
  for (const no of girdi.gorevler) {
    const o = gorevOnerisi(store, no, an.gun);
    if (!o) return reddet("kayit_yok");
    const g0 = store.gorevler.find((x) => x.kayitNo === o.kayitNo);
    const h: Hucre[] = [];
    hucre(h, B.gorev, o.once, o.sonra);
    if (o.gunYaz) hucre(h, B.son, g0?.son ?? "", o.tarih);
    if (o.saatYaz) hucre(h, B.saat, g0?.saat ?? "", o.saat);
    hucre(h, B.not, g0?.not ?? "", o.yeniNot);
    if (tamamla.has(no) && o.tamamlaOner) {
      hucre(h, B.durum, g0?.durum.trim() ?? "", TAMAM);
      hucre(h, B.tamamlanma, g0?.tamamlanma ?? "", an.gun);
    }
    if (h.length === 0) continue;
    const r = ref(store.uygulamaId, store.sekmeId.gorev, kayitNo(o.kayitNo));
    adimlar.push(yaz(r, h));
    kirli.push(r);
  }
  if (adimlar.length === 0) return reddet("degisiklik_yok");
  return planKur({ komutId: girdi.komutId, ad: "gorevleriDuzenle", kim, at: an.yazi, adimlar, kirli });
}
