import { Tablo, type TabloSutun } from "../../ds";
import { tutarMetni } from "./eslesmemisMetin";
import { SatirKaynagi } from "./SatirKaynagi";

interface Satir {
  kayitNo: string;
  tarih?: string;
  tutar: Record<string, number>;
  aciklama?: string;
  dosya?: string;
  yer?: { sekme: string; satir: number; baglanti?: string };
  not?: string;
}

/** The rows of one group of the Eşleşmemiş lists: date, amount, what was typed (with where the row is), the dosya, and "Bağla" for a person who may write. */
export function SatirTablosu<T extends Satir>({ ad, etiket, satirlar, bagla }: { ad: string; etiket: string; satirlar: readonly T[]; bagla?: (s: T) => void }) {
  const sutunlar: TabloSutun<T>[] = [
    { id: "tarih", baslik: "Tarih", hucre: (s) => s.tarih ?? "" },
    { id: "tutar", baslik: "Tutar", sag: true, hucre: (s) => <span className="es-tutar">{tutarMetni(s.tutar)}</span> },
    { id: "aciklama", baslik: "Açıklama", hucre: (s) => <>{s.aciklama ?? ""}<SatirKaynagi s={s} tamSatir={false} /></> },
    { id: "dosya", baslik: "Dosya", hucre: (s) => s.dosya ?? "" },
    ...(bagla ? [{ id: "bagla", baslik: "İşlem", hucre: (s: T) => <button type="button" className="btn ghost sm es-btn" onClick={() => bagla(s)}>Bağla</button> }] : []),
  ];
  return <Tablo ad={ad} etiket={etiket} sutunlar={sutunlar} satirlar={satirlar} anahtar={(s) => s.kayitNo} sinif="es-satirlar" />;
}
