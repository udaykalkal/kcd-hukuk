import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { anMetni, bugun, gunMetni } from "../../../cekirdek/tarih";
import type { YedekDurumu } from "../../../oturum/yedekTipleri";
import { Kart } from "../../ds";
import { yedekUyarisiYaz } from "../../app/yedekUyari";
import type { YedekHali } from "./useYedekDurumu";
import { ikinciKopyaMetni, ikinciKopyaOku, yedekAyrintisi, yedekNedeni, yedekYolUyarisi } from "./yedekMetin";
import { YedekPenceresi } from "./YedekPenceresi";

/** What happened to the backups, newest attempt first; a failure is never silent. */
function Durum({ d }: { d: YedekDurumu }) {
  const { son, sonBasarili, sonIndirme, sonGeriYukleme } = d;
  const ikinci = ikinciKopyaOku(son);
  return (
    <>
      {!son ? <p className="small">Henüz yedek yok.</p> : son.durum === "tamam" ? (
        <>
          <p className="small">Son yedek: {anMetni(son.zaman)} · doğrulandı</p>
          {yedekYolUyarisi(son) ? <p className="small ayar-uyari" role="status">{yedekYolUyarisi(son)}</p> : null}
          {yedekAyrintisi(son) ? <p className="small muted yedek-ayrinti">Ayrıntı: {yedekAyrintisi(son)}</p> : null}
        </>
      ) : (
        <>
          <p role="alert" className="small bad">
            {son.durum === "dogrulanamadi" ? "Son yedek doğrulanamadı" : "Son yedek denemesi başarısız"} ({anMetni(son.zaman)}). {yedekNedeni(son.hata, son.adim)}
          </p>
          {yedekAyrintisi(son) ? <p className="small muted">Ayrıntı: {yedekAyrintisi(son)}</p> : null}
          {sonBasarili ? <p className="small">Son sağlam yedek: {anMetni(sonBasarili.zaman)}</p> : <p className="small">Sağlam bir yedek yok.</p>}
        </>
      )}
      {ikinci ? <p role={ikinci.durum === "alinamadi" ? "alert" : undefined} className={ikinci.durum === "alinamadi" ? "small bad" : "small muted"}>{ikinciKopyaMetni(ikinci)}</p> : null}
      {sonIndirme ? <p className="small muted">Bilgisayara son indirme: {gunMetni(bugun(new Date(sonIndirme.zaman)))}</p> : sonBasarili && !d.indirmeGerekli ? <p className="small muted">Henüz hiçbir yedek bilgisayara indirilmedi.</p> : null}
      {d.indirmeGerekli ? <p className="small ayar-uyari">Bu ay bir yedeği kendi bilgisayarınıza indirin: büro hesabı kaybolursa Drive’daki yedekler de gider.</p> : null}
      {sonGeriYukleme?.durum === "yarim" ? (
        <p role="alert" className="small bad">{hataMetni("geri_yukleme_yarim")}</p>
      ) : sonGeriYukleme ? (
        <p className="small muted">Son geri yükleme: {anMetni(sonGeriYukleme.zaman)}</p>
      ) : null}
    </>
  );
}

/** Ayarlar › Veri ve bakım › Yedekleme (yönetici): the last backup, "Şimdi yedekle", and the list to download or bring back. */
export function YedekKarti({ d }: { d: YedekHali }) {
  const [mesgul, setMesgul] = useState(false);
  const [ileti, setIleti] = useState<{ tur: "iyi" | "kotu"; metin: string } | null>(null);
  const [liste, setListe] = useState(false);
  const { kapi, durum, hata } = d;
  if (!kapi) return null;

  async function yedekle() {
    if (!kapi) return;
    setMesgul(true);
    setIleti(null);
    const s = await kapi.al();
    if (!s.ok) setIleti({ tur: "kotu", metin: hataMetni(s.kod, s.p) });
    else if (s.deger.calisiyor) setIleti({ tur: "iyi", metin: "Başka bir yedek şu an alınıyor; birazdan burada görünür." });
    else {
      yedekUyarisiYaz("");
      setIleti({ tur: "iyi", metin: "Yedek alındı ve doğrulandı." });
    }
    await d.yenile();
    setMesgul(false);
  }

  return (
    <Kart
      baslik="Yedekleme"
      aciklama="Her gün, ilk giren yönetici ile bütün kayıtların yedeği Drive’daki yedek klasörüne yazılır ve geri okunarak doğrulanır."
      dugmeler={
        <>
          <button type="button" className="btn" disabled={mesgul} onClick={() => void yedekle()}>Şimdi yedekle</button>
          <button type="button" className="btn" disabled={mesgul} onClick={() => setListe(true)}>Yedekler</button>
        </>
      }
    >
      {mesgul || durum?.calisiyor ? <p role="status" className="small">Yedek alınıyor…</p> : null}
      {hata ? (
        <>
          <p role="alert" className="small bad">{hata}</p>
          <div className="btn-row"><button type="button" className="btn sm" onClick={() => void d.yenile()}>Yeniden dene</button></div>
        </>
      ) : durum ? <Durum d={durum} /> : <p className="small muted">Yedek durumu okunuyor…</p>}
      {ileti ? <p role={ileti.tur === "kotu" ? "alert" : "status"} className={ileti.tur === "kotu" ? "small bad" : "small"}>{ileti.metin}</p> : null}
      {liste ? <YedekPenceresi kapi={kapi} onDegisti={d.yenile} onKapat={() => setListe(false)} /> : null}
    </Kart>
  );
}
