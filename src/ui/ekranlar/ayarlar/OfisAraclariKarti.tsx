import { ListeKarti, ListeSatiri } from "../../ds";
import { AvukatOnaylari } from "./AvukatOnaylari";
import { OfisOnaylari } from "./OfisOnaylari";

/** "Ofis araçları" (Ayarlar › Ofis): the office's approvals, the yönetici's bulk import and the way to Resmî tablolar. */
export function OfisAraclariKarti() {
  return (
    <ListeKarti baslik="Ofis araçları" etiket="Ofis araçları">
      <OfisOnaylari />
      <AvukatOnaylari />
      <ListeSatiri ton="accent" baslik="Resmî tablolar" alt="Resmî rakamlar Hukuk sayfasında tutulur." sag={<span className="ay-yon" aria-hidden="true">›</span>} href="#hukuk?s=resmi" />
    </ListeKarti>
  );
}
