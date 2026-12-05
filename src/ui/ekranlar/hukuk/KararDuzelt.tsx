import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { IctihatPlug, KararKunyesi } from "../../../servis/ictihat";
import { KaydetDugmesi, Pencere, TarihAlani } from "../../ds";
import { kararKunyeMetni } from "./KararEkle";

/**
 * "Düzelt" on an office decision (yönetici): the künye and the text are edited, and "Düzelt" adds the corrected decision and sends the
 * old one to the archive in the same step (`yerine`). Nothing is deleted; the old entry stays on record.
 */
export function KararDuzelt({ plug, kimlik, kunye: ilk, metin: ilkMetin, onKapat, onDuzeltildi }: {
  plug: IctihatPlug;
  kimlik: string;
  kunye: KararKunyesi;
  metin: string;
  onKapat: () => void;
  /** The corrected decision is in; `ad` is how it is named. */
  onDuzeltildi: (ad: string) => void;
}) {
  const [kunye, setKunye] = useState<KararKunyesi>(ilk);
  const [metin, setMetin] = useState(ilkMetin);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  const degisti = metin !== ilkMetin || (Object.keys(ilk) as (keyof KararKunyesi)[]).some((a) => kunye[a] !== ilk[a]);
  const eksik = !(kunye.esas.trim() || kunye.karar.trim()) || !(kunye.mahkeme.trim() || kunye.daire.trim());
  const koy = (alan: keyof KararKunyesi, deger: string) => setKunye((k) => ({ ...k, [alan]: deger }));

  async function duzelt() {
    setMesgul(true);
    setHata("");
    const r = await plug.kararEkle({ kunye, metin, yerine: kimlik });
    setMesgul(false);
    if (!r.ok) {
      setHata(hataMetni(r.kod, r.p ?? {}));
      return;
    }
    onDuzeltildi(kararKunyeMetni(kunye));
    onKapat();
  }

  return (
    <Pencere
      baslik="Kararı düzelt"
      altBaslik="Eski kayıt aramadan çıkarılır, silinmez."
      boyut="L"
      disKapatir={false}
      onKapat={onKapat}
      alt={
        <div className="btn-row">
          <KaydetDugmesi type="button" calisiyor={mesgul} disabled={!degisti || eksik} onClick={() => void duzelt()}>Düzelt</KaydetDugmesi>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      }
    >
      <div className="kk">
        <form className="kk-form" aria-label="Künye" onSubmit={(e) => { e.preventDefault(); if (degisti && !eksik && !mesgul) void duzelt(); }}>
          <div className="field">
            <label htmlFor="kd-mahkeme">Mahkeme</label>
            <input id="kd-mahkeme" className="input" value={kunye.mahkeme} onChange={(e) => koy("mahkeme", e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="kd-daire">Daire</label>
            <input id="kd-daire" className="input" value={kunye.daire} onChange={(e) => koy("daire", e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="kd-esas">Esas no</label>
            <input id="kd-esas" className="input" placeholder="2023/1234" value={kunye.esas} onChange={(e) => koy("esas", e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="kd-karar">Karar no</label>
            <input id="kd-karar" className="input" placeholder="2024/567" value={kunye.karar} onChange={(e) => koy("karar", e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="kd-tarih">Karar tarihi</label>
            <TarihAlani id="kd-tarih" deger={kunye.tarih} onDegis={(iso) => koy("tarih", iso)} kisayol={false} takvim={false} />
          </div>
        </form>
        <div className="field">
          <label htmlFor="kd-metin">Karar metni</label>
          <textarea id="kd-metin" className="textarea kk-metin" rows={10} value={metin} onChange={(e) => setMetin(e.target.value)} />
        </div>
        {hata ? <p className="small kk-hata" role="alert">{hata}</p> : null}
      </div>
    </Pencere>
  );
}
