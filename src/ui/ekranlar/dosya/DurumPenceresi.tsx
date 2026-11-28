import { useState } from "react";
import { secilirAsamalar, SECILIR_DURUMLAR } from "../../../alan/dosya/durum";
import type { DosyaTur } from "../../../alan/dosya/sorgular";
import { DURUM } from "../../../sema/durumlar";
import { alindi } from "../../../oturum/kayitSonucu";
import { Pencere } from "../../ds";
import { useKomut } from "../../kancalar";
import { useYeni } from "../../app/yeniBaglam";

const KANUN_YOLU: readonly string[] = [DURUM.karar, DURUM.istinaf, "Karar", "Kanun yolu"];

/**
 * "Durumu değiştir" (plan D6), or with `asama` the confirmation of a tapped step (D5). After a decision the window stays
 * to offer the appeal deadline (D7); nothing is added by itself.
 */
export function DurumPenceresi({ tur, no, simdiki, asama, onKapat }: { tur: DosyaTur; no: string; simdiki: string; asama?: string; onKapat: () => void }) {
  const komut = useKomut();
  const yeni = useYeni();
  const secenekler = SECILIR_DURUMLAR[tur];
  const [durum, setDurum] = useState(secenekler.includes(simdiki) ? simdiki : (secenekler[0] ?? ""));
  const [sureOner, setSureOner] = useState(false);
  const adimMi = asama !== undefined && secilirAsamalar(tur).includes(asama);
  const baslik = adimMi ? "Aşamayı değiştir" : "Durumu değiştir";

  async function kaydet() {
    const y = adimMi ? await komut.calistir("dosyaAsamaSec", { dosya: no, asama }) : await komut.calistir("dosyaDurumSec", { dosya: no, durum });
    if (!alindi(y)) return;
    if (tur !== "arabuluculuk" && tur !== "sorusturma" && KANUN_YOLU.includes(adimMi ? asama : durum)) setSureOner(true);
    else onKapat();
  }

  return (
    <Pencere baslik={baslik} onKapat={onKapat} boyut="S" disKapatir={false}>
      {sureOner ? (
        <div>
          <p>Kanun yolu süresi var mı? Süre, kararın (ya da kanun yolu kararının) tebliğinden başlar.</p>
          <div className="btn-row">
            <button type="button" className="btn primary" onClick={() => { onKapat(); yeni.ac("Süre", { dosya: no }); }}>Süre ekle</button>
            <button type="button" className="btn ghost" onClick={onKapat}>Şimdi değil</button>
          </div>
        </div>
      ) : (
        <form aria-label={baslik} onSubmit={(e) => { e.preventDefault(); void kaydet(); }}>
          {adimMi ? (
            <p>Dosyanın aşaması <strong>{asama}</strong> olsun mu?</p>
          ) : (
            <>
              <label className="small" htmlFor="dp-durum">Durum</label>
              <select id="dp-durum" className="select" value={durum} onChange={(e) => setDurum(e.target.value)}>
                {secenekler.map((d) => <option key={d}>{d}</option>)}
              </select>
              <p className="small muted">Dosyayı kapatmak için ⋯ › Kapat.</p>
            </>
          )}
          <div className="btn-row">
            <button type="submit" className="btn primary" disabled={komut.calisiyor || (!adimMi && durum === simdiki)}>Kaydet</button>
            <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
          </div>
        </form>
      )}
    </Pencere>
  );
}
