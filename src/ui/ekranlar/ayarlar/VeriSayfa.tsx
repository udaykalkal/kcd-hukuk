import { ListeKarti } from "../../ds";
import { KaldirilanlarKarti } from "./KaldirilanlarKarti";
import { useOturum, useYonetici } from "../../kancalar";
import { BaglanPaneli } from "../baglan/Baglan";
import { BekleyenPaneli } from "../baglan/Bekleyen";
import { YazimDuzeltmePaneli } from "../baglan/YazimDuzeltme";
import { BakimSatiri } from "./BakimSatiri";
import { Denetim } from "./Denetim";
import { Gelismis } from "./Gelismis";
import { GorevTemizleKarti } from "./GorevTemizle";
import { HakkindaKarti } from "./HakkindaKarti";
import { MuvekkilBirlestirKarti } from "./MuvekkilBirlestir";
import { TemizBaslangicSatiri } from "./TemizBaslangic";
import { useYedekDurumu } from "./useYedekDurumu";
import { VeriBulgulari } from "./VeriBulgulari";
import { VeriDisaAktarSatiri } from "./VeriDisaAktar";
import { VeriDurumu } from "./VeriKaynagi";
import { YedekAyrintisi, YedekKarti } from "./YedekKarti";

/**
 * The page "Veri ve bakım": the state of the records, what waits to be written, then (yönetici only) the backup, the
 * correction tools and maintenance, and Hakkında. Until the records are connected and a person is chosen the chooser is
 * the page; the backup stays in reach there, because an empty database is brought back from it.
 */
export function VeriSayfa() {
  const o = useOturum();
  const yonetici = useYonetici();
  const d = useYedekDurumu(yonetici ? o.islem.yedekKapisi() : null);
  const yedek = d.kapi ? <YedekKarti d={d} /> : null;
  if (!o.isaretci || !o.profil) {
    return (
      <>
        <BaglanPaneli />
        {yedek}
        <HakkindaKarti />
      </>
    );
  }
  return (
    <>
      <VeriDurumu />
      <BekleyenPaneli simdi={() => Date.now()} />
      {yedek}
      <KaldirilanlarKarti />
      <HakkindaKarti />
      {yonetici ? (
        <Gelismis ozet="Dışa aktarma, denetim kaydı, bakım, düzeltme araçları" ikon="scale">
          <ListeKarti baslik="Düzeltme araçları" etiket="Düzeltme araçları">
            <VeriBulgulari />
            <YazimDuzeltmePaneli />
            <MuvekkilBirlestirKarti />
            <GorevTemizleKarti />
          </ListeKarti>
          <ListeKarti baslik="Bakım" etiket="Bakım">
            <BakimSatiri d={d} />
            {d.kapi ? <li className="ls-pencere"><YedekAyrintisi d={d} /></li> : null}
            <TemizBaslangicSatiri />
            <VeriDisaAktarSatiri />
            <Denetim />
          </ListeKarti>
        </Gelismis>
      ) : null}
    </>
  );
}
