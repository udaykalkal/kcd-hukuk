import { useEffect, useState } from "react";
import { Ikon } from "../../app/Ikon";
import { useOturum } from "../../kancalar";

/**
 * The Şablonlar tab while no template folder is chosen. The yönetici is told what to do and where; everyone else is told who
 * does it. (Ayarlar › Takvim ve Drive has no folder chooser yet, so the button leads there.)
 */
export function SablonBos() {
  const oturum = useOturum();
  const [yonetici, setYonetici] = useState(false);
  useEffect(() => {
    let canli = true;
    void oturum.islem.anahtarDurumu().then((s) => {
      if (canli) setYonetici(s.ok && s.deger.yonetici);
    });
    return () => {
      canli = false;
    };
    // read once when the tab opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="empty kartta">
      <div className="art neutral"><Ikon ad="file" /></div>
      {yonetici ? (
        <>
          <h3>Şablon klasörü seçilmedi</h3>
          <p>Şablonlar, ofisin seçeceği bir Drive klasöründeki dosyalardır.</p>
          <a className="btn primary" href="#ayarlar?g=takvim">Klasörü seç</a>
        </>
      ) : (
        <>
          <h3>Şablon klasörü seçilmedi</h3>
          <p>Şablon klasörünü yönetici seçer.</p>
        </>
      )}
    </div>
  );
}
