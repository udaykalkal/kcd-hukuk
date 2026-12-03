import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { YedekDosyasi, YedekKapisi } from "../../../oturum/yedekTipleri";
import { FormAlani, FormIzgara, KapanirKalir, OnayKonusu, Pencere } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { yedekBasligi } from "./yedekMetin";

type Sonuc = { tur: "bitti"; once: string | null; bakim: boolean; atlanan: number } | { tur: "olmadi"; metin: string; /** The safety copy before the restore could not be taken. */ onceYok: boolean } | null;


/** Bringing a backup back: what will happen, the day typed as the yes, and where the earlier state was put. */
export function GeriYuklePenceresi({ kapi, dosya, onBitti, onKapat }: { kapi: YedekKapisi; dosya: YedekDosyasi; onBitti: () => Promise<void>; onKapat: () => void }) {
  const o = useOturum();
  const { gun, baslik } = yedekBasligi(dosya.ad);
  const [yazilan, setYazilan] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [sonuc, setSonuc] = useState<Sonuc>(null);

  const yonetici = useYonetici();
  async function yukle(onceYedeksiz = false) {
    setMesgul(true);
    setSonuc(null);
    // `onceYedeksiz` goes only on the second press, and only the administrator is offered it
    const s = await kapi.geriYukle(dosya.id, dosya.ad, onceYedeksiz ? { onceYedeksiz: true } : undefined);
    if (s.ok) setSonuc({ tur: "bitti", once: s.deger.once ?? null, bakim: s.deger.bakimAcikKaldi === true, atlanan: s.deger.atlanan ?? 0 });
    else setSonuc({ tur: "olmadi", onceYok: s.kod === "yedek_once_alinamadi" && (s.p?.neden === undefined || s.p.neden === "yedek_cok_buyuk"), metin: `${hataMetni(s.kod, s.p)}${s.p?.dosya ? ` Tablo: “${s.p.dosya}”.` : ""}${s.p?.once ? ` Geri yüklemeden önceki durum “${s.p.once}” adlı yedekte duruyor.` : ""}${s.p?.yarim && s.kod !== "geri_yukleme_yarim" ? " Geri yükleme yarım kaldı; kayıtlar yazmaya kapalı. Yeniden geri yükleyin." : ""}` });
    // the screens show what the database holds now
    if (s.ok || s.p?.yarim) void o.islem.baglan();
    await onBitti();
    setMesgul(false);
  }

  const bitti = sonuc?.tur === "bitti";
  return (
    <Pencere
      baslik="Yedeği geri yükle"
      boyut="M"
      disKapatir={false}
      onKapat={() => { if (!mesgul) onKapat(); }}
      alt={
        <>
          <button type="button" className="btn ghost" disabled={mesgul} onClick={onKapat}>{bitti ? "Kapat" : "Vazgeç"}</button>
          {bitti ? null : <button type="button" className="btn danger dolu" disabled={mesgul || yazilan.trim() !== gun} onClick={() => void yukle()}>Geri yükle</button>}
        </>
      }
    >
      <div className="pencere-form">
        <OnayKonusu ikon="drive" ton="red" ad={baslik} alt="Yedeği geri yüklenir" />
        <KapanirKalir kapanirBaslik="Değişir" kapanir="O yedekten sonra yazılanlar ekrandan kalkar. Geri yükleme sürerken kimse yazamaz." kalir="Önce bugünkü durum ayrı bir yedek olarak saklanır. Giriş yapabilenler listesi, klasör ve takvim ayarları korunur." />
        {bitti ? null : (
          <FormIzgara>
            <FormAlani etiket="Yedeğin günü" htmlFor="gy-gun" yardim={`Onaylamak için yazın: ${gun}`}>
              <input id="gy-gun" className="input" autoComplete="off" aria-label={`Onaylamak için yedeğin gününü yazın (${gun})`} value={yazilan} disabled={mesgul} onChange={(e) => setYazilan(e.target.value)} />
            </FormAlani>
          </FormIzgara>
        )}
        {bitti ? null : <p className="small muted gy-ekip-not">Yedekteki ekip listesinde etkin kimse yoksa bugünkü ekip listesi korunur; kimse dışarıda kalmaz.</p>}
        {mesgul ? <p role="status" className="small">Geri yükleniyor… Pencereyi ve sayfayı kapatmayın.</p> : null}
        {sonuc?.tur === "bitti" ? (
          <p role="status" className="small">
            Geri yüklendi.{sonuc.once ? ` Önceki durum “${sonuc.once}” adlı yedekte duruyor.` : ""}{sonuc.atlanan > 0 ? ` Yedekte bu programın açmadığı ${sonuc.atlanan} tablo vardı; geri yüklenmedi.` : ""}{sonuc.bakim ? " Bakım modu elle açılmıştı; açık kaldı." : ""}
          </p>
        ) : sonuc ? (
          <>
            <p role="alert" className="small bad">
              {sonuc.metin}
              {sonuc.onceYok ? " Yine de geri yüklerseniz bugünkü veriler yedeksiz kalır; geri yüklenen yedekten sonra yazılanlar ekrandan kalkar ve geri getirilemez." : ""}
            </p>
            {sonuc.onceYok && yonetici ? (
              <div className="btn-row">
                <button type="button" className="btn" disabled={mesgul || yazilan.trim() !== gun} onClick={() => void yukle(true)}>Önce yedek almadan geri yükle</button>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </Pencere>
  );
}
