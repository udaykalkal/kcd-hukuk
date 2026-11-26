import { useState } from "react";
import { gunMetni } from "../../../cekirdek/tarih";
import { YonetimSatiri } from "../ayarlar/YonetimSatiri";
import { AktarimPenceresi } from "./AktarimPenceresi";
import { useAktarim } from "./useAktarim";

const SON_YAZMA: Record<string, string> = { bitti: "tamamlandı", durduruldu: "durduruldu", gunluk_sinir: "günlük sınıra takıldı", sigmiyor: "yazılmadı (günlük hak yetmiyor)", hata: "hata ile durdu" };

/**
 * İçe aktarım raporu, a row of Ayarlar › Veri ve bakım: the last preview and the last trial write in one line; the row opens
 * the window (docs/VERITABANI.md §8). Only the yönetici sees it. The preview reads only; the write changes no record.
 */
export function VeritabaniAktarimPaneli() {
  const d = useAktarim();
  const [acik, setAcik] = useState(false);
  if (!d.magaza || d.yonetici !== true) return null;
  const n = d.sayilar?.toplam;
  const onizleme = d.onizleme && n !== undefined ? `Son önizleme: ${n.toLocaleString("tr-TR")} kayıt (devir günü ${gunMetni(d.onizlemeGunu)})` : "Henüz önizlenmedi";
  const yazma = d.sonuc ? `Son yazma: ${SON_YAZMA[d.sonuc.durum] ?? d.sonuc.durum}` : "Henüz yazılmadı";

  return (
    <YonetimSatiri
      baslik="İçe aktarım raporu"
      ipucu="Kayıtların yazım kurallarına göre incelenmesi: sayılar, düzeltilenler ve eşleşmeyenler. Kayıtların kendisi değişmez."
      durum={`${onizleme} · ${yazma}`}
      acik={acik}
      onAc={() => setAcik(true)}
    >
      <AktarimPenceresi d={d} onKapat={() => setAcik(false)} />
    </YonetimSatiri>
  );
}
