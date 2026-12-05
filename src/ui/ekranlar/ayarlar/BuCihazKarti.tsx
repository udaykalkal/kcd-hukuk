import { useState } from "react";
import { ortakMi, ortakYaz } from "../../../oturum/ortakBilgisayar";
import { Anahtar, Kart, Pencere } from "../../ds";
import { taslakSaklamayiSil } from "../belge/taslakDurum";

/** "Bu cihaz" (Ayarlar › Ben): "Ortak bilgisayar" and removing this person's drafts from the device. */
export function BuCihazKarti({ altta }: { altta?: boolean } = {}) {
  const [silSor, silSorKoy] = useState(false);
  const [silindi, silindiKoy] = useState(false);
  const [ortak, ortakKoy] = useState(() => (typeof localStorage === "undefined" ? false : ortakMi(localStorage)));
  return (
    <>
      <Kart
        altta={altta}
        baslik="Ortak bilgisayar"
        aciklama="Açıkken bu bilgisayarda taslak ve konuşma saklanmaz"
      >
        <Anahtar
          etiket="Ortak bilgisayar"
          yalniz
          acik={ortak}
          onDegis={(a) => { if (ortakYaz(typeof localStorage === "undefined" ? null : localStorage, a)) ortakKoy(a); }}
        />
      </Kart>
      <Kart
        altta={altta}
        baslik="Taslaklarım"
        aciklama="Bu bilgisayardaki kopyalar; Drive'daki belgelere dokunulmaz"
        durum={silindi ? "Taslaklarınızın bu cihazdaki kopyaları silindi. Drive dosyalarına dokunulmadı." : undefined}
        dugmeler={<button type="button" className="btn" onClick={() => silSorKoy(true)}>Taslaklarımı bu cihazdan sil</button>}
      />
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
          <p>Taslaklarınızın bu cihazdaki kopyaları silinir. Dosyaya bağlı olanların büro kayıtlarındaki kopyası durur: öteki bilgisayarlarınızda açılır, orada üzerinde çalışırsanız buraya da yeniden gelir. Dosyasız taslaklar geri getirilemez. Drive&apos;a kaydedilmiş belgeler ve başka kişilerin taslakları etkilenmez.</p>
        </Pencere>
      ) : null}
    </>
  );
}
