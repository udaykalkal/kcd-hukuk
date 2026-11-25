import { useMemo, useState } from "react";
import { bugun } from "../../../cekirdek/tarih";
import { birlestirmeCiftleri } from "../../../oturum/birlestirVeri";
import { Kart } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { BirlestirPenceresi } from "./BirlestirPenceresi";

/**
 * Müvekkil birleştir (Ayarlar › Yönetim), the card: how many pairs look like one client written twice, and the button that opens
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
    <Kart
      baslik="Müvekkil birleştir"
      aciklama="Aynı müvekkil iki kez yazılmışsa kayıtlarını tek müvekkilde toplar. Hiçbir kayıt silinmez; birleşen kayıt 'Birleştirildi' olarak kalır."
      durum={`${sayi.toLocaleString("tr-TR")} olası çift`}
      dugmeler={<button type="button" className="btn" onClick={() => setAcik(true)}>Aç</button>}
    >
      {acik ? <BirlestirPenceresi onKapat={() => setAcik(false)} /> : null}
    </Kart>
  );
}
