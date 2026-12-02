import { ListeKarti } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { Gelismis } from "./Gelismis";
import { TopluIceAktar } from "./TopluIceAktar";
import { BuroProfiliKarti } from "./BuroProfiliKarti";
import { DriveKarti } from "./DriveKarti";
import { EkipKarti } from "./EkipKarti";
import { FotoTasimaKarti } from "./FotoTasimaKarti";
import { OfisAraclariKarti } from "./OfisAraclariKarti";
import { SablonKlasoruKarti } from "./SablonKlasoruKarti";
import { TakvimKarti } from "./TakvimKarti";

/** The page "Ofis": the team, the office's profile, its Drive folders and calendar, and its tools. */
export function OfisSayfa() {
  const o = useOturum();
  const yonetici = useYonetici();
  const bagli = o.magaza !== null && o.magaza.baglantiDosyasi !== undefined;
  return (
    <>
      {bagli ? (
        <>
          <EkipKarti />
          <BuroProfiliKarti />
        </>
      ) : <div className="set-note">Önce büro kayıtlarına bağlanın. Ekip ve büro profili büro ayarlarından okunur.</div>}
      <DriveKarti />
      <SablonKlasoruKarti />
      <TakvimKarti />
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
