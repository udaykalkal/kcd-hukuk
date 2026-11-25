import { tarihOku } from "../../cekirdek/tarih";
import { gunYaz } from "../../cekirdek/sure";
import { takvimHucresiOku, takvimIsteniyor } from "../../cekirdek/takvimHucresi";
import { RENK, davetliler, isaretSatiri, zamanAraligi, type IstenenSonuc } from "../takvimOrtak";
import type { SureDeposu, SureSatiri } from "./depo";

export interface SureAyari {
  /** The görev calendar of the dosya's büro, `null` when none is bound or writable. */
  takvim: string | null;
  buroAdi: string;
  ekipEposta: Readonly<Record<string, string>>;
}

/**
 * Wanted Calendar event for one süre, in the same shape as a hearing's. A süre that is gone, cancelled or switched off
 * wants none (`yok`: an event of ours is cancelled); a done one is left as it is (`dokunma`); an open one is all-day on
 * its safe last day.
 */
export function istenenSure(kayit: SureSatiri | null, depo: SureDeposu, ayar: SureAyari): IstenenSonuc {
  if (!kayit || !depo.sureler.some((s) => s.kayitNo === kayit.kayitNo)) return "yok";
  const durum = kayit.durum.trim();
  if (durum === "İptal") return "yok";
  if (durum === "Yapıldı") return "dokunma";
  const hucre = takvimHucresiOku(kayit.takvim ?? "");
  if (!takvimIsteniyor(hucre, false)) return "yok";
  if (!ayar.takvim) return "takvim_yok";
  const dosya = depo.dosyalar.find((d) => d.kayitNo === kayit.dosya);
  const guvenli = tarihOku(kayit.guvenli);
  const son = tarihOku(kayit.sonGun);
  const tarih = (guvenli.ok ? guvenli.deger : null) ?? (son.ok ? son.deger : kayit.sonGun);
  const sonYazi = son.ok ? gunYaz(son.deger) : kayit.sonGun;
  const karsi = kayit.karsi === "Evet";
  const muvekkil = dosya?.muvekkil ?? "";
  const baslik = `Süre · ${karsi ? "İşlem günü · " : ""}${kayit.baslik}${muvekkil ? ` · ${muvekkil}` : ""}`;
  const ad = dosya ? `${dosya.kayitNo} · ${dosya.ad}` : kayit.dosya;
  const isaret = isaretSatiri(kayit.kayitNo, "sure");
  const z = zamanAraligi(tarih, "");
  return {
    takvim: ayar.takvim,
    baslik,
    yer: "",
    baslangic: z.baslangic,
    bitis: z.bitis,
    tumGun: true,
    saatDilimi: "Europe/Istanbul",
    aciklama: [ayar.buroAdi, ad, `Güvenli son gün: ${gunYaz(tarih)} · Kanuni son gün: ${sonYazi}`, isaret].filter(Boolean).join("\n"),
    katilimcilar: davetliler([kayit.sorumlu, ...hucre.kisiler], ayar.ekipEposta),
    renk: RENK.sure,
    isaret,
  };
}
