import { AyarKarti } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { BuroProfiliSatirlari } from "./BuroProfiliKarti";
import { DriveSatiri } from "./DriveKarti";
import { EkipKarti } from "./EkipKarti";
import { FotoTasimaKarti } from "./FotoTasimaKarti";
import { Gelismis } from "./Gelismis";
import { OfisAraclariKarti } from "./OfisAraclariKarti";
import { TakvimSatiri } from "./TakvimKarti";
import { TopluIceAktar } from "./TopluIceAktar";
import { ListeKarti } from "../../ds";

/** The page "Ofis" (ayarlar-ofis.png): the team, the Büro lines (profile, hearing calendar, Drive folders with the templates), the Onaylar, and the one closed Gelişmiş line. */
export function OfisSayfa() {
  const o = useOturum();
  const yonetici = useYonetici();
  const bagli = o.magaza !== null && o.magaza.baglantiDosyasi !== undefined;
  return (
    <>
      {bagli ? <EkipKarti /> : <div className="set-note">Önce büro kayıtlarına bağlanın. Ekip ve büro profili büro ayarlarından okunur.</div>}
      <AyarKarti baslik="Büro">
        {bagli ? <BuroProfiliSatirlari /> : null}
        <TakvimSatiri />
        <DriveSatiri />
      </AyarKarti>
      <OfisAraclariKarti />
      {yonetici && bagli ? (
        <Gelismis ozet="Toplu içe aktarma, ekip fotoğraflarını taşıma" ikon="table">
          <FotoTasimaKarti />
          <ListeKarti baslik="Toplu içe aktarma" etiket="Toplu içe aktarma"><TopluIceAktar /></ListeKarti>
        </Gelismis>
      ) : null}
    </>
  );
}
