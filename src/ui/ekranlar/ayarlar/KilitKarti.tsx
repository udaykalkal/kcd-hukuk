import { useState } from "react";
import { KILIT_SECENEKLERI, kilitDakikasi, kilitDakikasiYaz } from "../../app/kilitSuresi";
import { Kart } from "../../ds";

/** "Ekran kilidi" of Ayarlar › Ben: how long the program may stand unused before it signs out, on this device. */
export function KilitKarti({ altta }: { altta?: boolean } = {}) {
  const [d, setD] = useState(kilitDakikasi);
  return (
    <Kart altta={altta} baslik="Ekran kilidi" aciklama="Kullanılmayınca oturumu kapatır. Bu cihaz için. Kilitlenince yeniden Google ile giriş yapılır; kaydedilmemiş form yazıları kaybolur.">
      <div className="seg" role="group" aria-label="Ekran kilidi süresi">
        {KILIT_SECENEKLERI.map((x) => <button key={x} type="button" aria-pressed={d === x} onClick={() => { kilitDakikasiYaz(x); setD(x); }}>{x === 0 ? "Kapalı" : `${x} dk`}</button>)}
      </div>
    </Kart>
  );
}
