import { useState } from "react";
import { ortakMi, ortakYaz } from "../../../oturum/ortakBilgisayar";
import { Anahtar, Kart, Pencere } from "../../ds";
import { taslakSaklamayiSil } from "../belge/taslakDurum";
import type { Tercih } from "./tercih";

/** "Bu cihaz" (Ayarlar › Ben): the lock time, "Ortak bilgisayar" and removing this person's drafts from the device. */
export function BuCihazKarti({ tercih, onTercih }: { tercih: Tercih; onTercih: (t: Tercih) => void }) {
  const [silSor, silSorKoy] = useState(false);
  const [silindi, silindiKoy] = useState(false);
  const [ortak, ortakKoy] = useState(() => (typeof localStorage === "undefined" ? false : ortakMi(localStorage)));
  return (
    <>
      <Kart
        baslik="Bu cihaz"
        aciklama="Ekran bir süre kullanılmayınca kapanır. Büro bağlanınca ofisin süresi bunu değiştirir. Kaydedilmemiş taslaklarınız çıkışta bu cihazda yalnız sizin için saklanır, 30 gün sonra silinir; başka bir yere gönderilmez."
        durum={silindi ? "Taslaklarınızın bu cihazdaki kopyaları silindi. Drive dosyalarına dokunulmadı." : `Ekran ${tercih.kilit} dakika sonra kapanır.`}
        dugmeler={<button type="button" className="btn ghost" onClick={() => silSorKoy(true)}>Taslaklarımı bu cihazdan sil</button>}
      >
        <div className="seg" role="group" aria-label="Kilit süresi">
          {[5, 15, 60].map((n) => (
            <button key={n} type="button" aria-pressed={tercih.kilit === n} onClick={() => onTercih({ ...tercih, kilit: n })}>
              {n} dk
            </button>
          ))}
        </div>
        <Anahtar
          etiket="Ortak bilgisayar"
          aciklama="Açıkken bu bilgisayarda hiçbir taslak ya da bekleyen değişiklik saklanmaz ve çıkışta bu sayfanın sakladığı her şey silinir. Ortak kullanılan bir bilgisayardaysanız açın."
          acik={ortak}
          onDegis={(a) => { if (ortakYaz(typeof localStorage === "undefined" ? null : localStorage, a)) ortakKoy(a); }}
        />
      </Kart>
      {silSor ? (
        <Pencere
          baslik="Taslaklarımı bu cihazdan sil"
          boyut="S"
          disKapatir={false}
          onKapat={() => silSorKoy(false)}
          alt={
            <>
              <button type="button" className="btn ghost" onClick={() => silSorKoy(false)}>Vazgeç</button>
              <button type="button" className="btn" onClick={() => { void taslakSaklamayiSil(); silindiKoy(true); silSorKoy(false); }}>Sil</button>
            </>
          }
        >
          <p>Kaydedilmemiş taslaklarınızın bu cihazdaki kopyaları silinir ve geri getirilemez. Drive&apos;a kaydedilmiş belgeler ve başka kişilerin taslakları etkilenmez.</p>
        </Pencere>
      ) : null}
    </>
  );
}
