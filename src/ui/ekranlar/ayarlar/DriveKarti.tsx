import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { AyarSatiri, Pencere, PencereAlt, Rozet } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { SablonKlasoruPenceresi } from "../belge/SablonKlasoruPenceresi";
import { useOfisSablonlari } from "../belge/ofisSablonlari";

/**
 * "Drive klasörleri" (Ayarlar › Ofis › Büro): ONE line for the folders the program works in, with the office's template folder in it:
 * which büro is written to, which is only read, how many templates. Everyone sees it; only the yönetici chooses, changes or forgets the
 * main büro's template folder (another büro's own folder is bound in its büro window). Forgetting only drops the mapping: nothing in Drive is touched.
 */
export function DriveSatiri() {
  const o = useOturum();
  const { islem } = o;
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
  const sablon = !kok ? "şablon klasörü seçilmedi" : s.durum === "hata" ? "şablon klasörü şu an okunamıyor" : s.durum === "hazir" ? `şablonlar: ${s.kullanilabilir.length} şablon` : "şablonlar okunuyor…";
  return (
    <>
      <AyarSatiri
        ikon="folder"
        ton="teal"
        etiket="Drive"
        baslik="Drive klasörleri"
        alt={<>KCD yazılır · AYH salt okunur · {kok ? <a href={`https://drive.google.com/drive/folders/${kok.id}`} target="_blank" rel="noreferrer">{kok.ad || "Şablonlar"}</a> : null}{kok ? " · " : ""}{sablon}</>}
        sag={
          <>
            <Rozet ton={o.kimlikli ? "green" : "grey"}>{o.kimlikli ? "Bağlı" : "Bağlı değil"}</Rozet>
            {yonetici ? (
              kok ? (
                <>
                  <button type="button" className="btn" onClick={() => setSecici(true)}>Şablon klasörünü değiştir</button>
                  <button type="button" className="btn ghost" onClick={() => { setHata(""); setKaldirAcik(true); }}>Klasör bağlantısını kaldır</button>
                </>
              ) : (
                <button type="button" className="btn" onClick={() => setSecici(true)}>Şablon klasörü seç</button>
              )
            ) : null}
          </>
        }
      />
      {!yonetici ? <p className="small muted ayar-karti-not">{kok ? "Şablon klasörünü yönetici değiştirir." : "Şablon klasörünü yönetici seçer."}</p> : null}
      {secici ? <SablonKlasoruPenceresi {...(kok ? { baslangic: kok.id } : {})} onKapat={() => setSecici(false)} /> : null}
      {kaldirAcik ? (
        <Pencere baslik="Klasör bağlantısını kaldır" onKapat={() => setKaldirAcik(false)} boyut="S" alt={<PencereAlt onVazgec={() => setKaldirAcik(false)} eylem="Klasör bağlantısını kaldır" tehlike sirasinda="Kaldırılıyor…" calisiyor={mesgul} onEylem={() => void kaldir()} />}>
          <p>Şablon klasörü eşlemesi kaldırılsın mı? Şablonlar sekmesi boşalır; yönetici yeniden bir klasör seçebilir.</p>
          <p className="small muted">Drive’daki klasöre ve dosyalara dokunulmaz; hiçbir şey silinmez.</p>
          {hata ? <p role="alert" className="bs-hata">{hata}</p> : null}
        </Pencere>
      ) : null}
    </>
  );
}
