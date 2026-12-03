import { useState } from "react";
import { takvimBaglantisi } from "../../../alan/kayit/sorguTakvim";
import { AyarSatiri, Rozet } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { TakvimDegistirPenceresi } from "./TakvimDegistirPenceresi";

/** "Duruşma takvimi" (Ayarlar › Ofis › Büro): what the program may do with the hearing calendar, one pill; a yönetici switches the calendars here. */
export function TakvimSatiri() {
  const o = useOturum();
  const yonetici = useYonetici();
  const [acik, setAcik] = useState(false);
  const takvim = takvimBaglantisi(o.magaza?.baglanti);
  const bagli = o.magaza?.baglantiDosyasi !== undefined;
  const yok = takvim.durum === "yok";
  return (
    <>
      <AyarSatiri
        ikon="calendar"
        ton="green"
        etiket="Takvim"
        baslik="Duruşma takvimi"
        alt={yok ? "Bağlı değil" : `${takvim.durum === "yazilir" ? "Okunur ve yazılır" : "Yalnız okunur"} · ${takvim.ad}`}
        sag={<>{yok ? <Rozet ton="grey">Bağlı değil</Rozet> : <Rozet ton="green">Bağlı</Rozet>}{yonetici && bagli ? <button type="button" className="btn" onClick={() => setAcik(true)}>Takvimleri değiştir</button> : null}</>}
      />
      {acik ? <TakvimDegistirPenceresi onKapat={() => setAcik(false)} /> : null}
    </>
  );
}
