import { useState } from "react";
import { gunMetni } from "../../../cekirdek/tarih";
import { Kart } from "../../ds";
import { AktarimPenceresi } from "./AktarimPenceresi";
import { useAktarim } from "./useAktarim";

const SON_YAZMA: Record<string, string> = { bitti: "tamamlandı", durduruldu: "durduruldu", gunluk_sinir: "günlük sınıra takıldı", sigmiyor: "yazılmadı (günlük hak yetmiyor)", hata: "hata ile durdu" };

/**
 * Veritabanına aktarım (deneme), the card: the last preview and the last write in one line and the button that opens the
 * window (docs/VERITABANI.md §8). Only the yönetici sees it. The preview reads only; the write changes nothing in the tables.
 */
export function VeritabaniAktarimPaneli() {
  const d = useAktarim();
  const [acik, setAcik] = useState(false);
  if (!d.magaza || d.yonetici !== true) return null;
  const n = d.sayilar?.toplam;
  const onizleme = d.onizleme && n !== undefined ? `Son önizleme: ${n.toLocaleString("tr-TR")} kayıt (devir günü ${gunMetni(d.onizlemeGunu)})` : "Henüz önizlenmedi";
  const yazma = d.sonuc ? `Son yazma: ${SON_YAZMA[d.sonuc.durum] ?? d.sonuc.durum}` : "Henüz yazılmadı";

  return (
    <Kart
      baslik="Veritabanına aktarım"
      aciklama="Tablolardaki kayıtlar veritabanının biçimine çevrilir ve deneme veritabanına yazılır; tablolarda hiçbir şey değişmez."
      durum={`${onizleme} · ${yazma}`}
      dugmeler={<button type="button" className="btn" onClick={() => setAcik(true)}>Aç</button>}
    >
      {acik ? <AktarimPenceresi d={d} onKapat={() => setAcik(false)} /> : null}
    </Kart>
  );
}
