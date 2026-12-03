import { useState } from "react";
import { baglantiDurumu } from "../../../oturum/durum";
import { Pencere, PencereAlt } from "../../ds";
import { useOturum, useSorgu } from "../../kancalar";
import { KuruRapor } from "../baglan/Baglan";
import { YonetimSatiri } from "./YonetimSatiri";

const DURUM = (m: Parameters<typeof baglantiDurumu>[0]) => baglantiDurumu(m);

/** "Veri bulguları", a row of Ayarlar › Veri ve bakım (yönetici only): what the last read found wrong, kinds and counts only. */
export function VeriBulgulari() {
  const o = useOturum();
  const r = useSorgu(DURUM);
  const [acik, setAcik] = useState(false);
  if (!o.magaza) return null;
  return (
    <YonetimSatiri
      baslik="Veri bulguları"
      ipucu="Kayıtlar okunurken bulunan sorunların türü ve sayısı."
      durum={r.toplam.sorun > 0 ? "Okurken bulunan sorunlar" : "Okumada sorun bulunmadı"}
      acik={acik}
      onAc={() => setAcik(true)}
    >
      <Pencere baslik="Veri bulguları" boyut="L" onKapat={() => setAcik(false)} alt={<PencereAlt onVazgec={() => setAcik(false)} vazgec="Kapat" />}>
        <div className="ayar-pencere"><KuruRapor r={r} baslik="Son okuma" /></div>
      </Pencere>
    </YonetimSatiri>
  );
}
