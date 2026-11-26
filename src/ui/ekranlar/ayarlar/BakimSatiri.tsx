import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { Pencere } from "../../ds";
import type { YedekHali } from "./useYedekDurumu";
import { YonetimSatiri } from "./YonetimSatiri";

/**
 * "Bakım anahtarı", a row of Ayarlar › Veri ve bakım (yönetici only): while it is on nobody can write and everyone sees the
 * "Bakım" strip. A restore switches it on by itself; if that restore stopped half way, ending it takes a second press.
 */
export function BakimSatiri({ d }: { d: YedekHali }) {
  const { kapi, durum, hata } = d;
  const [acik, setAcik] = useState(false);
  const [eminMi, setEminMi] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const [ileti, setIleti] = useState("");
  if (!kapi) return null;
  const bakim = durum?.bakim;
  const yarim = bakim?.acik === true && bakim.neden === "geri_yukleme";

  async function cevir(yeni: boolean) {
    if (!kapi || mesgul) return;
    if (!yeni && yarim && !eminMi) {
      setEminMi(true);
      return;
    }
    setMesgul(true);
    setIleti("");
    const s = await kapi.bakim(yeni);
    if (!s.ok) setIleti(hataMetni(s.kod, s.p));
    await d.yenile();
    setEminMi(false);
    setMesgul(false);
  }

  return (
    <YonetimSatiri
      baslik="Bakım anahtarı"
      ipucu="Açıkken kimse kayıt yazamaz."
      durum={hata ? "Durum okunamadı" : !bakim ? "Okunuyor…" : bakim.acik ? "Açık: yazmalar durduruldu" : "Kapalı"}
      acik={acik}
      onAc={() => setAcik(true)}
    >
      <Pencere baslik="Bakım anahtarı" boyut="S" onKapat={() => { setAcik(false); setEminMi(false); setIleti(""); }}>
        <div className="pencere-form">
          <p className="small">Açıkken kimse kayıt yazamaz; herkes ekranın üstünde “Bakım” yazısını görür. Kayıtlar okunmaya devam eder.</p>
          {hata ? (
            <>
              <p role="alert" className="small bad">{hata}</p>
              <div className="btn-row"><button type="button" className="btn sm" onClick={() => void d.yenile()}>Yeniden dene</button></div>
            </>
          ) : bakim ? (
            <>
              {yarim ? <p role="alert" className="small bad">Geri yükleme yarıda kaldı: kayıtlar eksik olabilir. Önce Yedekler listesinden bir yedeği geri yükleyin.</p> : null}
              <div className="btn-row">
                {bakim.acik ? (
                  <button type="button" className="btn" disabled={mesgul} onClick={() => void cevir(false)}>{eminMi ? "Yine de bitir" : "Bakımı bitir"}</button>
                ) : (
                  <button type="button" className="btn primary" disabled={mesgul} onClick={() => void cevir(true)}>Bakımı başlat</button>
                )}
              </div>
            </>
          ) : <p className="small muted">Durum okunuyor…</p>}
          {ileti ? <p role="alert" className="small bad">{ileti}</p> : null}
        </div>
      </Pencere>
    </YonetimSatiri>
  );
}
