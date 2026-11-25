import { takvimHucresiKimlik, takvimHucresiSecim } from "../../cekirdek/takvimHucresi";
import { H } from "../../sema/yazi";
import { ayrintiAnahtariYaz } from "../takvimOrtak";
import { anlik, bos, ekipKisa, gorevBul, kayitNo } from "./kural";
import { planKur, reddet, ref, yaz } from "./plan";
import type { KayitDeposu, PlanSonuc } from "./tipler";

export interface GorevTakvimSecimi {
  komutId: string;
  gorev: string;
  durum: "ekle" | "yok";
  /** Short names of the extra invited teammates. */
  kisiler?: string[];
}

export interface GorevTakvimKimligi {
  komutId: string;
  gorev: string;
  takvimKimligi: string;
}

function hucreYaz(store: KayitDeposu, no: string, ham: string, yeni: string, ad: string, komutId: string, simdi: Date, kim: string, kirli: boolean): PlanSonuc {
  const sonra = ayrintiAnahtariYaz(ham, "takvimKimligi", yeni);
  if (sonra === null) return reddet("alan_salt_okunur", "takvim");
  if (sonra === ham.trim()) return reddet("degisiklik_yok");
  const r = ref(store.uygulamaId, store.sekmeId.gorev, kayitNo(no));
  return planKur({ komutId, ad, kim, at: anlik(simdi).yazi, adimlar: [yaz(r, [{ alan: H.ayrinti, once: ham.trim() || null, sonra }])], kirli: kirli ? [r] : [] });
}

/** The "Takvime ekle / Takvimden çıkar" choice of a görev or toplantı: only the cell changes, the record is marked dirty. */
export function gorevTakvimSecimiYaz(store: KayitDeposu, g: GorevTakvimSecimi, simdi: Date, kim: string): PlanSonuc {
  const r = gorevBul(store, g.gorev);
  if (!r) return reddet("kayit_yok");
  const kisiler = (g.kisiler ?? []).flatMap((k) => {
    const kisa = ekipKisa(store, k);
    return kisa ? [kisa] : [];
  });
  return hucreYaz(store, r.kayitNo, r.ayrintiHam ?? "", takvimHucresiSecim(r.takvimKimligi, g.durum, kisiler), "gorevTakvimSecimiYaz", g.komutId, simdi, kim, true);
}

/** Written by the reconciler after it made an event; it never marks the row dirty again (no loop). */
export function gorevTakvimKimligiYaz(store: KayitDeposu, g: GorevTakvimKimligi, simdi: Date, kim: string): PlanSonuc {
  const r = gorevBul(store, g.gorev);
  if (!r) return reddet("kayit_yok");
  if (bos(g.takvimKimligi)) return reddet("zorunlu_alan", "takvimKimligi");
  return hucreYaz(store, r.kayitNo, r.ayrintiHam ?? "", takvimHucresiKimlik(r.takvimKimligi, g.takvimKimligi.trim()), "gorevTakvimKimligiYaz", g.komutId, simdi, kim, false);
}
