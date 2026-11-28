import { useState } from "react";
import { Pencere } from "../../ds";
import { useKomut } from "../../kancalar";
import { alindi } from "../../../oturum/kayitSonucu";
import { KisiSecimi } from "../ortak/KisiSecimi";

/** "Sorumluyu değiştir" on a file or a client (plan D15): pick the lawyer; the previous one's open work can move too. */
export function SorumluPenceresi({ tur, no, simdiki, onKapat }: { tur: "dosya" | "muvekkil"; no: string; simdiki: string; onKapat: () => void }) {
  const komut = useKomut();
  const [kisi, setKisi] = useState(simdiki);
  const [acikIsler, setAcikIsler] = useState(true);
  return (
    <Pencere baslik="Sorumluyu değiştir" onKapat={onKapat} boyut="S" disKapatir={false}>
      <form
        aria-label="Sorumluyu değiştir"
        onSubmit={(e) => {
          e.preventDefault();
          void komut.calistir("sorumluDegistir", { tur, no, sorumlu: kisi, acikIsler }).then((y) => {
            if (alindi(y)) onKapat();
          });
        }}
      >
        <KisiSecimi id="sr-kisi" etiket="Sorumlu avukat" deger={kisi} onDegis={setKisi} />
        <label className="small">
          <input type="checkbox" checked={acikIsler} onChange={(e) => setAcikIsler(e.target.checked)} />{" "}
          {tur === "muvekkil" ? "Açık dosyaları, görevleri ve süreleri de geçsin" : "Açık görev ve süreleri de geçsin"}
        </label>
        <p className="small muted">Yalnız {simdiki || "şimdiki sorumlu"} üzerindeki açık işler geçer. Takvimde yalnız programın açtığı kayıtlar güncellenir.</p>
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={komut.calisiyor || kisi === simdiki || kisi === ""}>Kaydet</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}
