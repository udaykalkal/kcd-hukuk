import { useState } from "react";
import { ortakMi, ortakYaz } from "../../../oturum/ortakBilgisayar";
import { Anahtar, Kart, Pencere } from "../../ds";
import { taslakSaklamayiSil } from "../belge/taslakDurum";

/** "Bu cihaz" (Ayarlar › Ben): "Ortak bilgisayar" and removing this person's drafts from the device. There is no screen lock. */
export function BuCihazKarti({ altta }: { altta?: boolean } = {}) {
  const [silSor, silSorKoy] = useState(false);
  const [silindi, silindiKoy] = useState(false);
  const [ortak, ortakKoy] = useState(() => (typeof localStorage === "undefined" ? false : ortakMi(localStorage)));
  return (
    <>
      <Kart
        altta={altta}
        baslik="Bu cihaz"
        aciklama="Kaydedilmemiş taslaklarınız çıkışta bu cihazda yalnız sizin için saklanır, 30 gün sonra silinir; başka bir yere gönderilmez. Program ekranı kendiliğinden kilitlemez: bilgisayarın başından ayrılırken kilitleyin."
        durum={silindi ? "Taslaklarınızın bu cihazdaki kopyaları silindi. Drive dosyalarına dokunulmadı." : undefined}
        dugmeler={<button type="button" className="btn ghost" onClick={() => silSorKoy(true)}>Taslaklarımı bu cihazdan sil</button>}
      >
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
