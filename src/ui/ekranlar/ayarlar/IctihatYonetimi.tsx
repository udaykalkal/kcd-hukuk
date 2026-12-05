import { useMemo, useState } from "react";
import { ictihatAktarici, OFIS_KAYNAGI, type IctihatPlug } from "../../../servis/ictihat";
import { BekleSatiri, Pencere, PencereAlt } from "../../ds";
import { useOturumOpsiyonel } from "../../kancalar";
import { useKaynaklar } from "../hukuk/IctihatArama";
import { KaynakOzetleri } from "../hukuk/KaynakOzetleri";
import { KaynakYonetimi } from "../hukuk/KaynakYonetimi";
import { YonetimSatiri } from "./YonetimSatiri";

/**
 * The yönetici's part of the case-law search, two rows of Ayarlar › Asistan ve İçtihat: which sources the office holds (download,
 * remove) and the daily check ("Şimdi güncelle"). The İçtihat page itself only reads the sources.
 */
export function IctihatYonetimi({ plug: verilen }: { plug?: IctihatPlug }) {
  const oturum = useOturumOpsiyonel();
  const ofis = !verilen && oturum?.kimlikli === true;
  const plug = useMemo(() => verilen ?? (ofis ? ictihatAktarici((u, i) => fetch(u, i)) : null), [verilen, ofis]);
  const { kaynaklar, hata, yenile } = useKaynaklar(plug);
  const [kaynakAcik, setKaynakAcik] = useState(false);
  const [guncelAcik, setGuncelAcik] = useState(false);
  if (!plug) return null;
  const hazir = kaynaklar?.filter((k) => k.hazir && k.kaynak !== OFIS_KAYNAGI).length;
  const durum = hata ? "Okunamadı" : hazir === undefined ? "Okunuyor…" : hazir === 0 ? "Henüz aranabilir kaynak yok" : `${hazir.toLocaleString("tr-TR")} kaynak hazır`;
  return (
    <>
      <YonetimSatiri
        baslik="İçtihat kaynakları"
        ipucu="Ofisin karar aramasında hangi kaynakların bulunacağını seçersiniz: indirir ya da kaldırırsınız."
        durum={durum}
        acik={kaynakAcik}
        onAc={() => setKaynakAcik(true)}
      >
        <Pencere baslik="İçtihat kaynakları" boyut="L" onKapat={() => setKaynakAcik(false)} alt={<PencereAlt onVazgec={() => setKaynakAcik(false)} vazgec="Kapat" />}>
          {kaynaklar ? <KaynakYonetimi plug={plug} kaynaklar={kaynaklar.filter((k) => k.kaynak !== OFIS_KAYNAGI)} yenile={() => void yenile()} ofis={ofis} /> : hata ? <p className="small muted" role="alert">{hata}</p> : <BekleSatiri sinif="small muted" metin="Kaynaklar okunuyor…" />}
        </Pencere>
      </YonetimSatiri>
      <YonetimSatiri
        baslik="İçtihat güncelleme"
        ipucu="Kaynaklar her gün kendiliğinden kontrol edilir; buradan şimdi de güncelleyebilirsiniz."
        durum="Kaynakları şimdi güncelle"
        acik={guncelAcik}
        onAc={() => setGuncelAcik(true)}
      >
        <KaynakOzetleri plug={plug} yonetici onKapat={() => setGuncelAcik(false)} />
      </YonetimSatiri>
    </>
  );
}
