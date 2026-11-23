import { useEffect, useState } from "react";

const KALEM = ["Dosya", "Müvekkil", "Duruşma", "Görev", "Not", "Süre", "Tahsilat", "Belge"] as const;

/** Opens a form. It does not write a cell and it does not invent a kayıt no. */
export function YeniMenu({ acik, baslangic, onKapat }: { acik: boolean; baslangic: string; onKapat: () => void }) {
  const [kalem, setKalem] = useState(baslangic);
  useEffect(() => {
    if (acik) setKalem(baslangic);
  }, [acik, baslangic]);
  if (!acik) return null;
  return (
    <div className="scrim" onClick={onKapat}>
      <div className="cmd" role="dialog" aria-label="Yeni" onClick={(e) => e.stopPropagation()}>
        <div className="menu">
          {KALEM.map((ad) => (
            <button key={ad} type="button" className="mi" onClick={() => setKalem(ad)}>{ad}</button>
          ))}
        </div>
        {kalem ? <p role="status">Kaydedilmedi. {kalem} formu açıldı. Hücre yazılmadı.</p> : null}
      </div>
    </div>
  );
}
