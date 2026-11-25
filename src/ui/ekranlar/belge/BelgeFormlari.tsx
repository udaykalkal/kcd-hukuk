import { KANALLAR, type Kanal, type Taslak } from "../../../alan/belge/sorgular";
import type { Bicim } from "../../../servis/disaAktar";
import { Pencere } from "../../ds";
import { EYLEM_IKONU, KAYIT_IKONU } from "../../ikonHaritasi";
import { BICIMLER } from "./belgeYardim";

/** "Drive'a kaydet": the format and the place the paper goes to, then the save. */
export function DriveFormu({ taslak, bicim, onBicim, onKaydet, onKapat }: { taslak: Taslak; bicim: Bicim; onBicim: (b: Bicim) => void; onKaydet: () => void; onKapat: () => void }) {
  return (
    <Pencere baslik="Drive’a kaydet" ikon={KAYIT_IKONU.drive} boyut="dar" onKapat={onKapat}>
      <div className="bw-form">
        <div className="seg" role="group" aria-label="Biçim">
          {BICIMLER.filter(([b]) => b !== "pdf").map(([b, ad]) => (
            <button key={b} type="button" aria-pressed={bicim === b} onClick={() => onBicim(b)}>{ad}</button>
          ))}
        </div>
        <p className="small muted">{taslak.dosyaNo ? `${taslak.dosyaNo} klasörüne` : "Dosyasız çalışmalar klasörüne"}</p>
        <div className="btn-row">
          <button type="button" className="btn primary" onClick={onKaydet}>Kaydet</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </div>
    </Pencere>
  );
}

/** "Sunuldu olarak işaretle": channel, date and an optional evrak no. Only a mark; nothing is filed. */
export function SunulduFormu({
  kanal,
  onKanal,
  tarih,
  onTarih,
  evrak,
  onEvrak,
  hata,
  onIsaretle,
  onKapat,
}: {
  kanal: Kanal;
  onKanal: (k: Kanal) => void;
  tarih: string;
  onTarih: (t: string) => void;
  evrak: string;
  onEvrak: (e: string) => void;
  hata: string;
  onIsaretle: () => void;
  onKapat: () => void;
}) {
  return (
    <Pencere baslik="Sunuldu olarak işaretle" ikon={EYLEM_IKONU.tamamla} boyut="dar" disKapatir={false} onKapat={onKapat}>
      <div className="bw-form">
        <div className="seg" role="group" aria-label="Kanal">
          {KANALLAR.map((k) => (
            <button key={k} type="button" aria-pressed={kanal === k} onClick={() => onKanal(k)}>{k}</button>
          ))}
        </div>
        <div className="field">
          <label htmlFor="bw-tarih">Tarih</label>
          <input id="bw-tarih" className="input num" value={tarih} onChange={(e) => onTarih(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="bw-evrak">Evrak no (isteğe bağlı)</label>
          <input id="bw-evrak" className="input" value={evrak} onChange={(e) => onEvrak(e.target.value)} />
        </div>
        <p className="small muted">Bu yalnız bir işarettir; program UYAP'a başvuru yapmaz.</p>
        {hata ? <p className="err" role="alert">{hata}</p> : null}
        <div className="btn-row">
          <button type="button" className="btn primary" onClick={onIsaretle}>İşaretle</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </div>
    </Pencere>
  );
}
