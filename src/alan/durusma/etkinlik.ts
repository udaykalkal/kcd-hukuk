import { baglantilar, dosyaBul, metin, type DosyaDeposu } from "../dosya/depo";
import { katla } from "../ortak";
import { durusmaBul, sonucluMu } from "./ortak";

/** The Calendar event a hearing should have: the reconciler makes the real one equal to this (docs/MIMARI.md §7). */
export interface Istenen {
  takvim: string;
  baslik: string;
  yer: string;
  baslangic: string;
  bitis: string;
  tumGun: boolean;
  saatDilimi: "Europe/Istanbul";
  aciklama: string;
  katilimcilar: string[];
  /** The line the reconciler finds the event by when the id is lost (K-224). */
  isaret: string;
}

export interface TakvimAyari {
  /** The Duruşma calendar of the dosya's büro (K-226), or null when none is chosen. */
  takvim: string | null;
  /** The büro's name for the first description line. */
  buroAdi: string;
}

const gunSonra = (iso: string): string => new Date(new Date(`${iso}T12:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);

/**
 * What the Calendar should show for one hearing: nothing when the record is gone (`yok`, the event is deleted only if it
 * carries our marker), nothing to touch when the hearing is over (`dokunma`, K-223), else the event. Pure.
 */
export function istenenEtkinlik(d: DosyaDeposu, kayitNo: string, ayar: TakvimAyari, bugun: string): Istenen | "yok" | "dokunma" | "takvim_yok" {
  const h = durusmaBul(d, kayitNo);
  if (!h) return "yok";
  if (h.tarih === "" || h.tarih < bugun || sonucluMu(h.kayit)) return "dokunma";
  if (!ayar.takvim) return "takvim_yok";
  const dosyaNo = baglantilar(h.kayit, "dosya")[0] ?? "";
  const dosya = dosyaBul(d, dosyaNo);
  const ad = metin(h.kayit, "konu") || (dosya ? metin(dosya.kayit, "konu") || dosya.kayit.kayitNo : dosyaNo);
  const muvekkil = dosya ? metin(dosya.kayit, "muvekkil") : "";
  const baslik = `Duruşma · ${ad}${metin(h.kayit, "sekil") === "e-Duruşma" ? " (E-duruşma)" : ""}${muvekkil ? ` · ${muvekkil}` : ""}`;
  const isaret = `KCD-ID: ${h.kayit.kayitNo}/m-durusma`;
  const adlar = metin(h.kayit, "katilan").split(",").map((x) => x.trim()).filter(Boolean);
  const katilimcilar = adlar.flatMap((a) => {
    const k = Object.keys(d.ekipEposta).find((x) => katla(x) === katla(a));
    return k ? [d.ekipEposta[k] as string] : [];
  });
  const [bas, bit, tumGun] = h.saat
    ? [`${h.tarih}T${h.saat}:00`, `${h.tarih}T${String(Number(h.saat.slice(0, 2)) + 1).padStart(2, "0")}:${h.saat.slice(3)}:00`, false]
    : [h.tarih, gunSonra(h.tarih), true];
  return {
    takvim: ayar.takvim,
    baslik,
    yer: metin(h.kayit, "mahkeme") || (dosya ? metin(dosya.kayit, "merci") : ""),
    baslangic: bas as string,
    bitis: bit as string,
    tumGun: tumGun as boolean,
    saatDilimi: "Europe/Istanbul",
    aciklama: [ayar.buroAdi, `${dosyaNo} · ${ad}`, isaret].join("\n"),
    katilimcilar,
    isaret,
  };
}
