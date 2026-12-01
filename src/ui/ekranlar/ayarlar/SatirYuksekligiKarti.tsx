import { YOGUNLUKLAR } from "../../../cekirdek/boyut";
import { Kart, useYogunluk } from "../../ds";

/** "Satır yüksekliği" (Ayarlar › Ben): how much room a row of a list takes, on this device. */
export function SatirYuksekligiKarti({ altta }: { altta?: boolean } = {}) {
  const [yogunluk, yogunlukKoy] = useYogunluk();
  return (
    <Kart altta={altta} baslik="Satır yüksekliği" aciklama="Listelerde ve tablolarda satırların ne kadar yer kapladığı. Sıkı daha çok satır sığdırır, Geniş daha rahat okutur. Bu cihazda saklanır.">
      <div className="seg" role="group" aria-label="Satır yüksekliği">
        {YOGUNLUKLAR.map((y) => (
          <button key={y.id} type="button" aria-pressed={yogunluk === y.id} onClick={() => yogunlukKoy(y.id)}>
            {y.ad}
          </button>
        ))}
      </div>
    </Kart>
  );
}
