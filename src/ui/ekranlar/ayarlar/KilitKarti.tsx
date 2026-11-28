import { useState } from "react";
import { KILIT_SECENEKLERI, kilitDakikasi, kilitDakikasiYaz } from "../../app/kilitSuresi";
import { ListeKarti, ListeSatiri } from "../../ds";

/** "Ekran kilidi" of Ayarlar › Ben: how long the program may stand unused before it signs out, on this device. */
export function KilitKarti() {
  const [d, setD] = useState(kilitDakikasi);
  return (
    <ListeKarti baslik="Ekran kilidi" etiket="Ekran kilidi">
      <ListeSatiri
        ton="tas"
        baslik="Kullanılmayınca oturumu kapat"
        alt="Bu cihaz için. Kilitlenince yeniden Google ile giriş yapılır; kaydedilmemiş form yazıları kaybolur."
        sag={
          <div className="seg" role="group" aria-label="Ekran kilidi süresi">
            {KILIT_SECENEKLERI.map((x) => <button key={x} type="button" aria-pressed={d === x} onClick={() => { kilitDakikasiYaz(x); setD(x); }}>{x === 0 ? "Kapalı" : `${x} dk`}</button>)}
          </div>
        }
      />
    </ListeKarti>
  );
}
