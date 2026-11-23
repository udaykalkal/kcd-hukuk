import { hataMetni } from "../cekirdek/hata";
import { tarihOku } from "../cekirdek/tarih";
import { adimMetni, gunYaz, hesapMi, sureHesapla, type TebligTuru } from "../cekirdek/sure";

export interface SureOnizleme {
  buyuk: string;
  alt: string;
  metin: string;
  adimlar: string[];
}

const BOS: SureOnizleme = {
  buyuk: "—",
  alt: "Tarih girilince hesap burada görünür. Henüz bir dosyaya yazılmaz.",
  metin: "",
  adimlar: [],
};

/** Local preview. Nothing is written. A blank day stays quiet. */
export function sureOnizle(kuralId: string, tebligat: TebligTuru, gun: string, bugunIso: string): SureOnizleme {
  if (gun.trim() === "") return BOS;
  const okunan = tarihOku(gun);
  if (!okunan.ok) {
    return { buyuk: "—", alt: "", metin: "Ulaşma gününü GG.AA.YYYY yazın, örnek 22.11.2026.", adimlar: [] };
  }
  const sonuc = sureHesapla({ kuralId, baslangic: okunan.deger, tebligat, bugun: bugunIso });
  if (!hesapMi(sonuc)) {
    return { buyuk: "—", alt: "", metin: hataMetni(sonuc.kod, sonuc.p ?? {}), adimlar: [] };
  }
  return {
    buyuk: gunYaz(sonuc.guvenli),
    alt: `Kanuni son gün ${gunYaz(sonuc.kanuni)}. Kaydedilmedi.`,
    metin: "",
    adimlar: sonuc.adimlar.map(adimMetni),
  };
}
