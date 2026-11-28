import { Kart } from "../../ds";
import { useOturum } from "../../kancalar";
import { Anahtarlar } from "./Anahtarlar";
import { IctihatMakinesiKarti } from "./IctihatMakinesiKarti";
import { IctihatYonetimKarti } from "./IctihatYonetimKarti";

/** The page "Asistan ve İçtihat": the model and the keys, and the case-law search. All of it lives behind the sign-in. */
export function AsistanSayfa() {
  if (!useOturum().kimlikli) return <Kart baslik="Model ve içtihat" aciklama="Model, anahtar ve içtihat ayarları Google ile girişte açılır." />;
  return (
    <>
      <Anahtarlar />
      <IctihatMakinesiKarti />
      <IctihatYonetimKarti />
    </>
  );
}
