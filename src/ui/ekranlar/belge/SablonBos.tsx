import { useState } from "react";
import { Ikon } from "../../app/Ikon";
import { useYonetici } from "../../kancalar";
import { SablonKlasoruPenceresi } from "./SablonKlasoruPenceresi";

/**
 * The Şablonlar tab while no template folder is mapped. The yönetici opens the folder chooser from here; everyone else is
 * told who does it. The mapping is office-wide: one folder for everybody.
 */
export function SablonBos() {
  const yonetici = useYonetici();
  const [acik, setAcik] = useState(false);
  return (
    <div className="empty kartta">
      <div className="art neutral"><Ikon ad="file" /></div>
      <h3>Şablon klasörü seçilmedi</h3>
      {yonetici ? (
        <>
          <p>Şablonlar, ofisin Drive’ındaki bir klasörün dosyalarıdır. Klasörü bir kez seçin; bundan sonra buradan çalışır.</p>
          <button type="button" className="btn primary" onClick={() => setAcik(true)}>Klasörü seç</button>
        </>
      ) : (
        <p>Şablon klasörünü yönetici seçer.</p>
      )}
      {acik ? <SablonKlasoruPenceresi onKapat={() => setAcik(false)} /> : null}
    </div>
  );
}
