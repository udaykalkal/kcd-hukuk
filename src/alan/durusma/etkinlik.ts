import { takvimHucresiOku, takvimIsteniyor } from "../../cekirdek/takvimHucresi";
import { baglantilar, dosyaBul, metin, type DosyaDeposu } from "../dosya/depo";
import { RENK, davetliler, isaretSatiri, zamanAraligi, type Istenen, type IstenenSonuc } from "../takvimOrtak";
import { durusmaBul, sonucluMu } from "./ortak";

export type { Istenen };

export interface TakvimAyari {
  /** The Duruşma calendar of the dosya's büro (K-226), or null when none is chosen. */
  takvim: string | null;
  /** The büro's name for the first description line. */
  buroAdi: string;
}

/**
 * What the Calendar should show for one hearing: nothing when the record is gone (`yok`, the event is deleted only if it
 * carries our marker), nothing to touch when the hearing has a result (`dokunma`, K-223), else the event. A past hearing
 * is history too, with one exception: an entry still standing today or later belongs to a day it was moved away from,
 * and follows it back (none is ever made for a past day). Pure.
 */
export function istenenEtkinlik(d: DosyaDeposu, kayitNo: string, ayar: TakvimAyari, bugun: string): IstenenSonuc {
  const h = durusmaBul(d, kayitNo);
  if (!h) return "yok";
  if (h.tarih === "" || sonucluMu(h.kayit)) return "dokunma";
  const gecmis = h.tarih < bugun;
  // the choice cell: `yok` switches the entry off; empty keeps the hearing's default (an entry is wanted)
  const hucre = takvimHucresiOku(metin(h.kayit, "takvim"));
  if (!takvimIsteniyor(hucre, true)) return gecmis ? "dokunma" : "yok";
  if (!ayar.takvim) return gecmis ? "dokunma" : "takvim_yok";
  const dosyaNo = baglantilar(h.kayit, "dosya")[0] ?? "";
  const dosya = dosyaBul(d, dosyaNo);
  const ad = metin(h.kayit, "konu") || (dosya ? metin(dosya.kayit, "konu") || dosya.kayit.kayitNo : dosyaNo);
  const muvekkil = dosya ? metin(dosya.kayit, "muvekkil") : "";
  const baslik = `Duruşma · ${ad}${metin(h.kayit, "sekil") === "e-Duruşma" ? " (E-duruşma)" : ""}${muvekkil ? ` · ${muvekkil}` : ""}`;
  const isaret = isaretSatiri(h.kayit.kayitNo, "durusma");
  const adlar = [...metin(h.kayit, "katilan").split(",").map((x) => x.trim()).filter(Boolean), ...hucre.kisiler];
  const katilimcilar = davetliler(adlar, d.ekipEposta);
  const z = zamanAraligi(h.tarih, h.saat);
  return {
    takvim: ayar.takvim,
    baslik,
    yer: metin(h.kayit, "mahkeme") || (dosya ? metin(dosya.kayit, "merci") : ""),
    baslangic: z.baslangic,
    bitis: z.bitis,
    tumGun: z.tumGun,
    saatDilimi: "Europe/Istanbul",
    aciklama: [ayar.buroAdi, `${dosyaNo} · ${ad}`, isaret].join("\n"),
    katilimcilar,
    renk: dosya?.tur === "arabuluculuk" ? RENK.arabuluculuk : RENK.durusma,
    isaret,
    ...(gecmis ? { yalnizVarsa: true as const, yalnizGunuIleride: bugun } : {}),
  };
}
