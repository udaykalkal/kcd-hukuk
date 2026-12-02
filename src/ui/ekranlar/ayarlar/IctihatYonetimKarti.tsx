import { ListeKarti } from "../../ds";
import { useYonetici } from "../../kancalar";
import { Gelismis } from "./Gelismis";
import { IctihatYonetimi } from "./IctihatYonetimi";
import { KararYonetimi } from "./KararYonetimi";

/** "İçtihat yönetimi" (Ayarlar › Asistan ve İçtihat), the yönetici's: the office's sources, their update and its own decisions. */
export function IctihatYonetimKarti() {
  if (!useYonetici()) return null;
  return (
    <Gelismis ozet="İçtihat kaynakları, güncelleme ve kendi kararlarımız" ikon="scale">
      <ListeKarti baslik="İçtihat yönetimi" etiket="İçtihat yönetimi">
        <IctihatYonetimi />
        <KararYonetimi />
      </ListeKarti>
    </Gelismis>
  );
}
