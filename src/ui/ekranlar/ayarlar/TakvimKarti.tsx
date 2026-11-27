import { useState } from "react";
import { takvimBaglantisi } from "../../../alan/kayit/sorguTakvim";
import { Kart } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { TakvimDegistirPenceresi } from "./TakvimDegistirPenceresi";

/** "Takvim" (Ayarlar › Ofis): the hearing calendar and what the program may do with it; a yönetici switches the calendars here. */
export function TakvimKarti() {
  const o = useOturum();
  const yonetici = useYonetici();
  const [acik, setAcik] = useState(false);
  const takvim = takvimBaglantisi(o.magaza?.baglanti);
  const bagli = o.magaza?.baglantiDosyasi !== undefined;
  return (
    <Kart
      baslik="Takvim"
      aciklama="Duruşma takvimi."
      isik={takvim.durum === "yok" ? "kotu" : "iyi"}
      durum={takvim.durum === "yok" ? "Bağlı değil" : `${takvim.durum === "yazilir" ? "Okunur ve yazılır" : "Yalnız okunur"} · ${takvim.ad}`}
      dugmeler={yonetici && bagli ? <button type="button" className="btn" onClick={() => setAcik(true)}>Takvimleri değiştir</button> : undefined}
    >
      {acik ? <TakvimDegistirPenceresi onKapat={() => setAcik(false)} /> : null}
    </Kart>
  );
}
