import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { Kart, Pencere } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { SablonKlasoruPenceresi } from "../belge/SablonKlasoruPenceresi";
import { useOfisSablonlari } from "../belge/ofisSablonlari";

/**
 * "Şablon klasörü" in Ayarlar › Ofis: everyone sees which Drive folder the office's templates live in; only the
 * yönetici chooses, changes or forgets it. One folder for the whole office. Forgetting only drops the mapping: nothing in Drive is touched.
 */
export function SablonKlasoruKarti() {
  const { islem } = useOturum();
  const yonetici = useYonetici();
  const s = useOfisSablonlari();
  const [secici, setSecici] = useState(false);
  const [kaldirAcik, setKaldirAcik] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  const kok = s.kok;

  async function kaldir() {
    setMesgul(true);
    const y = await islem.sablonKlasoruYaz(null);
    setMesgul(false);
    if (!y.ok) {
      setHata(hataMetni(y.kod, y.p));
      return;
    }
    setKaldirAcik(false);
  }

  return (
    <Kart
      baslik="Şablon klasörü"
      aciklama="Ofisin dilekçe ve sözleşme şablonlarının durduğu Drive klasörü. Bütün ofis için tek klasör."
      isik={kok ? "iyi" : "kotu"}
      durum={kok ? undefined : "Seçilmedi"}
      dugmeler={
        yonetici ? (
          kok ? (
            <>
              <button type="button" className="btn" onClick={() => setSecici(true)}>Değiştir</button>
              <button type="button" className="btn ghost" onClick={() => { setHata(""); setKaldirAcik(true); }}>Klasör bağlantısını kaldır</button>
            </>
          ) : (
            <button type="button" className="btn primary" onClick={() => setSecici(true)}>Seç</button>
          )
        ) : undefined
      }
    >
      {kok ? (
        <ul className="set-list">
          <li className="set-row">
            <div className="set-l">
              <div className="set-lt">
                <div className="set-label"><a href={`https://drive.google.com/drive/folders/${kok.id}`} target="_blank" rel="noreferrer">{kok.ad || "Şablonlar"}</a></div>
                <div className="set-desc">{s.durum === "hata" ? "Klasör şu an okunamıyor." : s.durum === "hazir" ? `${s.kullanilabilir.length} şablon` : "Okunuyor…"}</div>
              </div>
            </div>
          </li>
        </ul>
      ) : null}
      {!yonetici ? <p className="small muted">{kok ? "Klasörü yönetici değiştirir." : "Şablon klasörünü yönetici seçer."}</p> : null}
      {secici ? <SablonKlasoruPenceresi {...(kok ? { baslangic: kok.id } : {})} onKapat={() => setSecici(false)} /> : null}
      {kaldirAcik ? (
        <Pencere baslik="Klasör bağlantısını kaldır" onKapat={() => setKaldirAcik(false)} boyut="S">
          <p>Şablon klasörü eşlemesi kaldırılsın mı? Şablonlar sekmesi boşalır; yönetici yeniden bir klasör seçebilir.</p>
          <p className="small muted">Drive’daki klasöre ve dosyalara dokunulmaz; hiçbir şey silinmez.</p>
          {hata ? <p role="alert" className="bs-hata">{hata}</p> : null}
          <div className="bs-alt">
            <span className="bs-bosluk" />
            <button type="button" className="btn" disabled={mesgul} onClick={() => setKaldirAcik(false)}>Vazgeç</button>
            <button type="button" className="btn primary" disabled={mesgul} onClick={() => void kaldir()}>Klasör bağlantısını kaldır</button>
          </div>
        </Pencere>
      ) : null}
    </Kart>
  );
}
