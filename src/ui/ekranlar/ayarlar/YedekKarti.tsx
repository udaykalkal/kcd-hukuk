import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { anMetni, bugun, gunMetni } from "../../../cekirdek/tarih";
import type { YedekDurumu } from "../../../oturum/yedekTipleri";
import { Bekle, BekleSatiri, AyarKarti, AyarSatiri, Rozet } from "../../ds";
import { yedekUyarisiYaz } from "../../app/yedekUyari";
import type { YedekHali } from "./useYedekDurumu";
import { ikinciKopyaMetni, ikinciKopyaOku, yedekAyrintisi, yedekNedeni, yedekYolUyarisi } from "./yedekMetin";
import { YedekPenceresi } from "./YedekPenceresi";

/** What happened to the backups, newest attempt first, as settings lines with ONE state pill; a failure is never silent and says where it stopped in words. */
function Durum({ d, indir }: { d: YedekDurumu; indir: () => void }) {
  const { son, sonBasarili, sonIndirme, sonGeriYukleme } = d;
  const indirmeMetni = sonIndirme ? `Bilgisayara son indirme: ${gunMetni(bugun(new Date(sonIndirme.zaman)))}` : sonBasarili && !d.indirmeGerekli ? "Henüz hiçbir yedek bilgisayara indirilmedi." : "Ayda bir kez indirmeniz önerilir";
  return (
    <>
      {!son ? <AyarSatiri ikon="folder" ton="grey" baslik="Son yedek" alt="Henüz yedek yok." sag={<Rozet ton="grey">Yok</Rozet>} /> : son.durum === "tamam" ? (
        <AyarSatiri ikon="folder" ton="green" baslik="Son yedek" alt={`${anMetni(son.zaman)} · doğrulandı`} sag={<Rozet ton="green">Sağlam</Rozet>} />
      ) : (
        <>
          <AyarSatiri ikon="folder" ton="red" baslik="Son yedek" alt={anMetni(son.zaman)} sag={<Rozet ton="red">{son.durum === "dogrulanamadi" ? "Doğrulanamadı" : "Başarısız"}</Rozet>} />
          <p role="alert" className="small bad">
            {son.durum === "dogrulanamadi" ? "Son yedek doğrulanamadı" : "Son yedek denemesi başarısız"} ({anMetni(son.zaman)}). {yedekNedeni(son.hata, son.adim)}
          </p>
          {sonBasarili ? <p className="small">Son sağlam yedek: {anMetni(sonBasarili.zaman)}</p> : <p className="small">Sağlam bir yedek yok.</p>}
        </>
      )}
      <AyarSatiri ikon="file" ton="blue" baslik="Bilgisayara indirilen kopya" alt={indirmeMetni} sag={<button type="button" className="btn" onClick={indir}>İndir</button>} />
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
    <AyarKarti
      baslik="Yedekleme"
      yalnizYonetici
      ust={
        <>
          <button type="button" className="btn" disabled={mesgul} onClick={() => setListe(true)}>Yedekler</button>
          <button type="button" className="btn tint" disabled={mesgul} onClick={() => void yedekle()}>Şimdi yedekle</button>
        </>
      }
    >
      <p className="small muted ayar-karti-not">Her gün, ilk giren yönetici ile bütün kayıtların yedeği Drive’daki yedek klasörüne yazılır ve geri okunarak doğrulanır.</p>
      <Bekle mesgul={Boolean(mesgul || durum?.calisiyor)} sinif="small" metin="Yedek alınıyor…" />
      {hata ? (
        <>
          <p role="alert" className="small bad">{hata}</p>
          <div className="btn-row"><button type="button" className="btn sm" onClick={() => void d.yenile()}>Yeniden dene</button></div>
        </>
      ) : durum ? <Durum d={durum} indir={() => setListe(true)} /> : <BekleSatiri sinif="small muted" metin="Yedek durumu okunuyor…" />}
      {ileti ? <p role={ileti.tur === "kotu" ? "alert" : "status"} className={ileti.tur === "kotu" ? "small bad" : "small"}>{ileti.metin}</p> : null}
      {liste ? <YedekPenceresi kapi={kapi} onDegisti={d.yenile} onKapat={() => setListe(false)} /> : null}
    </AyarKarti>
  );
}

/** Inside Gelişmiş: the technician's codes of the last backup (route, step, codes, the second copy), closed until asked. Never on the page itself. */
export function YedekAyrintisi({ d }: { d: YedekHali }) {
  const son = d.durum?.son;
  if (!son) return null;
  const ayrinti = yedekAyrintisi(son);
  const yol = yedekYolUyarisi(son);
  const ikinci = ikinciKopyaOku(son);
  if (!ayrinti && !yol && !ikinci) return null;
  return (
    <details className="yedek-ayrinti-kutu">
      <summary>Yedek ayrıntısı</summary>
      {yol ? <p className="small">{yol}</p> : null}
      {ayrinti ? <p className="small muted yedek-ayrinti">Ayrıntı: {ayrinti}</p> : null}
      {ikinci ? <p className="small muted">{ikinciKopyaMetni(ikinci)}</p> : null}
    </details>
  );
}
