import { useMemo, useState } from "react";
import { bugun } from "../../../cekirdek/tarih";
import { birlestirmeCiftleri } from "../../../oturum/birlestirVeri";
import { useOturum, useYonetici } from "../../kancalar";
import { BirlestirPenceresi } from "./BirlestirPenceresi";
import { YonetimSatiri } from "./YonetimSatiri";

/**
 * Müvekkil birleştir (Ayarlar › Veri ve bakım), the row: how many pairs look like one client written twice, and the button that opens
 * the window. Only a yönetici sees it. Looking changes nothing; a pair is merged only in the window, after the lawyer chose.
 */
export function MuvekkilBirlestirKarti() {
  const o = useOturum();
  const yonetici = useYonetici();
  const [acik, setAcik] = useState(false);
  const gun = useMemo(() => bugun(new Date()), []);
  const sayi = useMemo(() => birlestirmeCiftleri(o.magaza, gun).length, [o.magaza, gun]);
  if (!o.magaza || !yonetici) return null;
  return (
    <YonetimSatiri
      baslik="Müvekkil birleştir"
      ipucu="Aynı müvekkil iki kez yazılmışsa kayıtlarını tek müvekkilde toplar. Hiçbir kayıt silinmez; birleşen kayıt 'Birleştirildi' olarak kalır."
      durum={`${sayi.toLocaleString("tr-TR")} olası çift`}
      acik={acik}
      onAc={() => setAcik(true)}
    >
      <BirlestirPenceresi onKapat={() => setAcik(false)} />
    </YonetimSatiri>
  );
}
