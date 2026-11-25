import { useState } from "react";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { SURE_KURALLARI, type TebligTuru } from "../../../cekirdek/sure";
import { bugun } from "../../../cekirdek/tarih";
import type { ResmiGirdi } from "../../../servis/hesapla";
import { sureOnizle } from "../../../servis/sureOnizleme";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { KAYIT_IKONU } from "../../ikonHaritasi";
import { kayitSatiri } from "../../kayitDurumu";
import { Emsal } from "./Emsal";
import { Ictihat } from "./Ictihat";
import { Gundem } from "./Gundem";
import { HesaplaKart } from "./Hesapla";
import { resmiGirdiKur, resmiTabloGorunumu } from "../../../servis/resmiGirdi";
import { useOturum } from "../../kancalar";
import { ResmiTablolar } from "./ResmiTablolar";
import { ResmiTablolarKayitli } from "./ResmiTablolarKayitli";

const HUKUK = ["Süre hesabı", "Hesapla", "İçtihat", "Emsal", "Resmî tablolar", "Gündem"] as const;

const HUKUK_IKONU: Record<(typeof HUKUK)[number], IkonAd> = { "Süre hesabı": KAYIT_IKONU.sure, Hesapla: "hesap", İçtihat: "ictihat", Emsal: KAYIT_IKONU.mahkeme, "Resmî tablolar": "table", Gündem: "gundem" };

export function HukukSayfa({ okuma, simdi }: { okuma: OfisIzgara | null; simdi: Date }) {
  const [sekme, setSekme] = useState<(typeof HUKUK)[number]>("Süre hesabı");
  const o = useOturum();
  const [yerel, setTablo] = useState<ResmiGirdi>({});
  // connected: the tables are the office's, kept in the connection file; not connected: the typed values stay on this page
  const kayitli = o.magaza !== null && o.profil !== null && resmiTabloGorunumu(o.magaza) !== null;
  const tablo = kayitli && o.magaza ? resmiGirdiKur(o.magaza) : yerel;
  return (
    <div className="page hukuk">
      <div className="tabs-row">
        <div className="tabs" role="tablist">
          {HUKUK.map((ad) => (
            <button key={ad} type="button" className="tab" role="tab" aria-selected={sekme === ad} onClick={() => setSekme(ad)}><Ikon ad={HUKUK_IKONU[ad]} />{ad}</button>
          ))}
        </div>
      </div>
      {sekme === "Süre hesabı" ? <Sure simdi={simdi} /> : sekme === "Hesapla" ? <HesaplaKart tablo={tablo} /> : sekme === "Emsal" ? <Emsal okuma={okuma} /> : sekme === "Resmî tablolar" ? (kayitli ? <ResmiTablolarKayitli /> : <ResmiTablolar tablo={yerel} onTablo={setTablo} />) : sekme === "Gündem" ? <Gundem okuma={okuma} simdi={simdi} /> : <Ictihat />}
    </div>
  );
}

function Sure({ simdi }: { simdi: Date }) {
  const [kuralId, setKuralId] = useState(SURE_KURALLARI[0]?.id ?? "");
  const [teblig, setTeblig] = useState<TebligTuru>("uets");
  const [gun, setGun] = useState("");
  const oniz = sureOnizle(kuralId, teblig, gun, bugun(simdi));
  return (
    <section className="card sh">
      <div className="card-h"><h3 className="card-t">Süre hesabı</h3></div>
      <div className="card-b">
        <div className="sh-form">
          <div className="field">
            <label htmlFor="sh-tip">Süre</label>
            <select className="select" id="sh-tip" value={kuralId} onChange={(e) => setKuralId(e.target.value)}>
              {SURE_KURALLARI.map((k) => (
                <option key={k.id} value={k.id}>{k.ad}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="sh-tur">Tebliğ türü</label>
            <select className="select" id="sh-tur" value={teblig} onChange={(e) => setTeblig(e.target.value === "fiziki" ? "fiziki" : "uets")}>
              <option value="uets">Elektronik</option>
              <option value="fiziki">Fiziki</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="sh-gun">Ulaşma günü</label>
            <input className="input num" id="sh-gun" placeholder="22.11.2026" value={gun} onChange={(e) => setGun(e.target.value)} />
          </div>
        </div>
        {oniz.metin ? <p className="err" role="status">{oniz.metin}</p> : null}
        <div className="big-dates" style={{ marginTop: 16 }}>
          <div className="bd">
            <span className="eyebrow">Son gün</span>
            <span className="bd-v num">{oniz.buyuk}</span>
            <span className="small muted">{oniz.alt}</span>
          </div>
        </div>
        {oniz.adimlar.length > 0 ? (
          <ol>
            {oniz.adimlar.map((satir) => (
              <li key={satir}>{satir}</li>
            ))}
          </ol>
        ) : null}
        <div className="btn-row" style={{ marginTop: 16 }}>
          <p role="status">{kayitSatiri({ tur: "kapali" })}</p>
          <button type="button" className="btn primary" disabled title="Yazma kapalı. Bir dosyaya süre yazılmaz."><Ikon ad="hourglass" />Bir dosyaya süre olarak kaydet</button>
        </div>
      </div>
    </section>
  );
}
