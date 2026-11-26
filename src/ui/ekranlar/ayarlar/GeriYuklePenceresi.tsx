import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { YedekDosyasi, YedekKapisi } from "../../../oturum/yedekTipleri";
import { Pencere } from "../../ds";
import { useOturum } from "../../kancalar";
import { yedekBasligi } from "./yedekMetin";

type Sonuc = { tur: "bitti"; once: string | null; bakim: boolean } | { tur: "olmadi"; metin: string } | null;

/** Bringing a backup back: what will happen, the day typed as the yes, and where the earlier state was put. */
export function GeriYuklePenceresi({ kapi, dosya, onBitti, onKapat }: { kapi: YedekKapisi; dosya: YedekDosyasi; onBitti: () => Promise<void>; onKapat: () => void }) {
  const o = useOturum();
  const { gun, baslik } = yedekBasligi(dosya.ad);
  const [yazilan, setYazilan] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [sonuc, setSonuc] = useState<Sonuc>(null);

  async function yukle() {
    setMesgul(true);
    setSonuc(null);
    const s = await kapi.geriYukle(dosya.id, dosya.ad);
    if (s.ok) setSonuc({ tur: "bitti", once: s.deger.once ?? null, bakim: s.deger.bakimAcikKaldi === true });
    else setSonuc({ tur: "olmadi", metin: `${hataMetni(s.kod, s.p)}${s.p?.once ? ` Geri yüklemeden önceki durum “${s.p.once}” adlı yedekte duruyor.` : ""}` });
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
          {bitti ? null : <button type="button" className="btn primary" disabled={mesgul || yazilan.trim() !== gun} onClick={() => void yukle()}>Geri yükle</button>}
        </>
      }
    >
      <div className="pencere-form">
        <p><b>{baslik}</b> yedeği geri yüklenir. O yedekten sonra yazılanlar ekrandan kalkar.</p>
        <p className="small">Önce bugünkü durum ayrı bir yedek olarak saklanır. Geri yükleme sürerken kimse yazamaz. Giriş yapabilenler listesi, klasör ve takvim ayarları bugünkü haliyle korunur.</p>
        {bitti ? null : (
          <label className="small">
            Onaylamak için yedeğin gününü yazın ({gun})
            <input className="input" autoComplete="off" value={yazilan} disabled={mesgul} onChange={(e) => setYazilan(e.target.value)} />
          </label>
        )}
        {mesgul ? <p role="status" className="small">Geri yükleniyor… Pencereyi ve sayfayı kapatmayın.</p> : null}
        {sonuc?.tur === "bitti" ? (
          <p role="status" className="small">
            Geri yüklendi.{sonuc.once ? ` Önceki durum “${sonuc.once}” adlı yedekte duruyor.` : ""}{sonuc.bakim ? " Bakım modu elle açılmıştı; açık kaldı." : ""}
          </p>
        ) : sonuc ? <p role="alert" className="small bad">{sonuc.metin}</p> : null}
      </div>
    </Pencere>
  );
}
