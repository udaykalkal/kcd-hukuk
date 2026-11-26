import { takvimBaglantisi } from "../../../alan/kayit/sorguTakvim";
import { Kart } from "../../ds";
import { useOturum } from "../../kancalar";

/** "Takvim" (Ayarlar › Ofis): the hearing calendar and what the program may do with it. */
export function TakvimKarti() {
  const o = useOturum();
  const takvim = takvimBaglantisi(o.magaza?.baglanti);
  return <Kart baslik="Takvim" aciklama="Duruşma takvimi." isik={takvim.durum === "yok" ? "kotu" : "iyi"} durum={takvim.durum === "yok" ? "Bağlı değil" : `${takvim.durum === "yazilir" ? "Okunur ve yazılır" : "Yalnız okunur"} · ${takvim.ad}`} />;
}
