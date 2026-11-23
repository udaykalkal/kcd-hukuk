import { tarihOku } from "../../cekirdek/tarih";
import { gunYaz } from "../../cekirdek/sure";
import type { SureDeposu, SureSatiri } from "./depo";

export interface IstenenSure {
  takvimId: string;
  tumGun: true;
  tarih: string;
  ozet: string;
  aciklama: string;
  isaret: string;
}

/** Wanted Calendar event for one süre. Cancelled or missing → delete; done → leave the event. */
export function istenenSureEtkinligi(
  kayit: SureSatiri | null,
  depo: SureDeposu,
  ayar: { takvimId: string; buro: string },
): IstenenSure | "yok" | "dokunma" {
  if (!kayit || !depo.sureler.some((s) => s.kayitNo === kayit.kayitNo)) return "yok";
  const durum = kayit.durum.trim();
  if (durum === "İptal") return "yok";
  if (durum === "Yapıldı") return "dokunma";
  const dosya = depo.dosyalar.find((d) => d.kayitNo === kayit.dosya);
  const guvenli = tarihOku(kayit.guvenli);
  const son = tarihOku(kayit.sonGun);
  const tarih = (guvenli.ok ? guvenli.deger : null) ?? (son.ok ? son.deger : kayit.sonGun);
  const sonYazi = son.ok ? gunYaz(son.deger) : kayit.sonGun;
  const karsi = kayit.karsi === "Evet";
  const ozet = `${karsi ? "İŞLEM GÜNÜ (en erken)" : "SON GÜN (güvenli)"} · ${kayit.baslik} · ${dosya?.muvekkil ?? ""}`;
  const ad = dosya ? `${dosya.kayitNo} · ${dosya.ad}` : kayit.dosya;
  const isaret = `KCD-ID: ${kayit.kayitNo}/m-sure`;
  const aciklama = [ayar.buro, ad, `Güvenli son gün: ${gunYaz(tarih)} · Kanuni son gün: ${sonYazi}`, isaret].join("\n");
  return { takvimId: ayar.takvimId, tumGun: true, tarih, ozet, aciklama, isaret };
}
