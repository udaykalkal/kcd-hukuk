import { useState } from "react";
import { alindi } from "../../../oturum/kayitSonucu";
import { KaydetDugmesi, Pencere, TarihAlani } from "../../ds";
import { useKomut } from "../../kancalar";

/** "Avukata ödendi" on a chosen day (publish 1.24). */
export function OdendiPenceresi({ no, bugun, onKapat }: { no: string; bugun: string; onKapat: () => void }) {
  const komut = useKomut();
  const [tarih, setTarih] = useState(bugun);
  return (
    <Pencere baslik="Avukata ödendi" onKapat={onKapat} boyut="S" disKapatir={false}>
      <form
        aria-label="Avukata ödendi"
        onSubmit={(e) => {
          e.preventDefault();
          void komut.calistir("avukataOdendi", { kayitNo: no, tarih }).then((y) => {
            if (alindi(y)) onKapat();
          });
        }}
      >
        <label className="small" htmlFor="od-tarih">Ödendiği gün</label>
        <TarihAlani id="od-tarih" deger={tarih} onDegis={setTarih} />
        <div className="btn-row">
          <KaydetDugmesi calisiyor={komut.calisiyor} disabled={tarih === ""}>Kaydet</KaydetDugmesi>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}
