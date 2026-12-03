import { AyarKarti, AyarSatiri } from "../../ds";
import { AvukatOnaylari } from "./AvukatOnaylari";
import { OfisOnaylari } from "./OfisOnaylari";

/** "Onaylar" (Ayarlar › Ofis): the office's approvals and the lawyers' approvals, each with its waiting count; and the way to Resmî tablolar. */
export function OfisAraclariKarti() {
  return (
    <AyarKarti baslik="Onaylar" etiket="Ofis araçları">
      <OfisOnaylari />
      <AvukatOnaylari />
      <AyarSatiri ikon="table" ton="teal" baslik="Resmî tablolar" alt="Resmî rakamlar Hukuk sayfasında tutulur" etiket="Resmî tablolar" sag={<a className="btn" href="#hukuk?s=resmi" aria-label="Resmî tablolar · Aç">Aç</a>} />
    </AyarKarti>
  );
}
