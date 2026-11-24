import { useEffect, useState } from "react";
import { YeniDosyaFormu, YeniMuvekkilFormu } from "../ekranlar/dosya/YeniFormlar";
import { Pencere } from "../ds";
import { useOturum } from "../kancalar";

/** The kinds the Yeni menu lists; the ones with a form yet are marked, the rest come with their own slice. */
const KALEM = ["Dosya", "Müvekkil", "Duruşma", "Görev", "Not", "Süre", "Tahsilat", "Belge"] as const;
const FORMLU: readonly string[] = ["Dosya", "Müvekkil"];

/** "Yeni" on every screen: picks what to make and opens its form. Nothing is written until the form is sent. */
export function YeniMenu({ acik, baslangic, onKapat }: { acik: boolean; baslangic: string; onKapat: () => void }) {
  const [kalem, setKalem] = useState(baslangic);
  const o = useOturum();
  useEffect(() => {
    if (acik) setKalem(baslangic);
  }, [acik, baslangic]);
  if (!acik) return null;
  const yazabilir = o.magaza !== null && o.profil !== null;
  return (
    <Pencere baslik="Yeni" onKapat={onKapat} disKapatir={false}>
      <div className="menu sekme" role="group" aria-label="Ne eklenecek">
        {KALEM.map((ad) => (
          <button key={ad} type="button" className="mi" disabled={!FORMLU.includes(ad)} title={FORMLU.includes(ad) ? undefined : "Bu form kendi bölümüyle gelir."} aria-pressed={kalem === ad} onClick={() => setKalem(ad)}>{ad}</button>
        ))}
      </div>
      {!yazabilir ? <p role="status" className="small">Yazmak için tablolara bağlanın ve kim olduğunuzu seçin.</p> : null}
      {yazabilir && kalem === "Dosya" ? <YeniDosyaFormu onKapat={onKapat} /> : null}
      {yazabilir && kalem === "Müvekkil" ? <YeniMuvekkilFormu onKapat={onKapat} /> : null}
      {yazabilir && !FORMLU.includes(kalem) ? <p className="small">Ne eklemek istediğinizi yukarıdan seçin.</p> : null}
    </Pencere>
  );
}
