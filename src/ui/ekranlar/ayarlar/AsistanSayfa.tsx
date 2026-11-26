import { Kart } from "../../ds";
import { useOturum } from "../../kancalar";
import { Anahtarlar } from "./Anahtarlar";
import { IctihatMakinesiKarti } from "./IctihatMakinesiKarti";
import { IctihatYonetimKarti } from "./IctihatYonetimKarti";
import type { Tercih } from "./tercih";
import { Zeka } from "./Zeka";

interface Girdi {
  tercih: Tercih;
  anahtarVar: boolean;
  claude: boolean;
  onTercih: (t: Tercih) => void;
  onAnahtar: (varMi: boolean) => void;
}

/** The page "Asistan ve İçtihat": the model and the keys, and the case-law search. */
export function AsistanSayfa({ tercih, anahtarVar, claude, onTercih, onAnahtar }: Girdi) {
  if (useOturum().kimlikli) {
    return (
      <>
        <Anahtarlar />
        <IctihatMakinesiKarti />
        <IctihatYonetimKarti />
      </>
    );
  }
  return (
    <>
      <Zeka tercih={tercih} claude={claude} onTercih={onTercih} onAnahtar={onAnahtar} />
      <Kart baslik="Yapay zeka" aciklama="Bu bilgisayarın anahtarı." isik={anahtarVar ? "iyi" : "kotu"} durum={anahtarVar ? "Anahtar bu bilgisayarda" : "Bağlı değil"} />
      <Kart baslik="İçtihat" aciklama="Arama servisi henüz yok." isik="kotu" durum="Bağlı değil" />
    </>
  );
}
