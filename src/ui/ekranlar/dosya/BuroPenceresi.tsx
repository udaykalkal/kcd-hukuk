import { useState } from "react";
import { buroEkipGorunumu } from "../../../oturum/ayarVeri";
import { alindi } from "../../../oturum/kayitSonucu";
import { Pencere } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";

/** "Büroyu değiştir" on a file or a client (publish 1.16): pick the office; a client's open files can move with them. */
export function BuroPenceresi({ tur, no, simdiki, onKapat }: { tur: "dosya" | "muvekkil"; no: string; simdiki: string; onKapat: () => void }) {
  const komut = useKomut();
  const o = useOturum();
  const burolar = o.magaza ? buroEkipGorunumu(o.magaza).burolar : [];
  const [buro, setBuro] = useState(simdiki);
  const [acikDosyalar, setAcikDosyalar] = useState(true);
  return (
    <Pencere baslik="Büroyu değiştir" onKapat={onKapat} boyut="S" disKapatir={false}>
      <form
        aria-label="Büroyu değiştir"
        onSubmit={(e) => {
          e.preventDefault();
          void komut.calistir("buroDegistir", { tur, no, buro, ...(tur === "muvekkil" ? { acikDosyalar } : {}) }).then((y) => {
            if (alindi(y)) onKapat();
          });
        }}
      >
        <label className="small" htmlFor="br-buro">Büro</label>
        <select id="br-buro" className="select" value={buro} onChange={(e) => setBuro(e.target.value)}>
          {burolar.some((b) => b.kod === simdiki) ? null : <option value={simdiki}>{simdiki || "—"}</option>}
          {burolar.filter((b) => !b.kapali || b.kod === simdiki).map((b) => <option key={b.kod} value={b.kod}>{b.ad || b.kod}</option>)}
        </select>
        {tur === "muvekkil" ? (
          <label className="small">
            <input type="checkbox" checked={acikDosyalar} onChange={(e) => setAcikDosyalar(e.target.checked)} />{" "}
            {simdiki || "Şimdiki büro"} altındaki açık dosyaları da taşı
          </label>
        ) : null}
        <p className="small muted">Takvimdeki eski kayıtlar kendiliğinden taşınmaz.</p>
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={komut.calisiyor || buro === simdiki || buro === ""}>Kaydet</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}
