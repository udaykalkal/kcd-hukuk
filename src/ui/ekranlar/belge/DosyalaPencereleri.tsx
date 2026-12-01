import { useState, useSyncExternalStore } from "react";
import { dosyaSatirlari } from "../../../alan/dosya/sorgular";
import { sureNolulari } from "../../../alan/kayit/sorgular";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { alindi } from "../../../oturum/kayitSonucu";
import { sureGorunum } from "../../../servis/sureGorunum";
import { useYeni } from "../../app/yeniBaglam";
import { Pencere } from "../../ds";
import { useKomut, useSorgu } from "../../kancalar";
import { sureTablosu } from "../dosya/SureBlok";
import { taslaktanBilgi } from "./taslakBilgi";
import { muvekkilSatirlari } from "../../../alan/dosya/sorgular";
import { taslakBul, taslaklariDinle, taslaklarOku, taslakYaz } from "./taslakDurum";

const TURLER = ["dava", "icra", "sorusturma", "arabuluculuk"] as const;
const kucuk = (s: string) => s.toLocaleLowerCase("tr");

/** "Dosyaya ekle" (publish 1.8): which file a draft belongs to, or a new file or client first. Saving to Drive then goes there. */
export function DosyayaEklePenceresi({ taslakId, onKapat }: { taslakId: string; onKapat: () => void }) {
  useSyncExternalStore(taslaklariDinle, taslaklarOku);
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const yeni = useYeni();
  const taslak = taslakBul(taslakId);
  const [ara, setAra] = useState("");
  const [secilen, setSecilen] = useState("");
  const dosyalar = (okuma ? TURLER.flatMap((t) => dosyaSatirlari(okuma, t)) : [])
    .filter((d) => (d.durum ?? "") !== "Kapandı" && (d.kayit ?? "") !== "")
    .map((d) => ({ no: d.kayit ?? "", ad: [d.kayit, d.muvekkil, d.konu].filter(Boolean).join(" · ") }))
    .filter((d) => kucuk(d.ad).includes(kucuk(ara.trim())));
  if (!taslak) return null;
  // what the draft itself says fills the new record; the person checks it before saving
  const bilgi = () => taslaktanBilgi(taslak.paragraflar, muvekkilSatirlari(okuma?.muvekkiller, okuma?.emekli));
  return (
    <Pencere baslik="Dosyaya ekle" boyut="S" onKapat={onKapat}>
      <form aria-label="Dosyaya ekle" onSubmit={(e) => { e.preventDefault(); if (!secilen) return; taslakYaz({ ...taslak, dosyaNo: secilen }); onKapat(); }}>
        <label className="small" htmlFor="de-ara">Dosya ara</label>
        <input id="de-ara" className="input" type="search" placeholder="Numara, müvekkil ya da konu" value={ara} onChange={(e) => { setAra(e.target.value); setSecilen(""); }} />
        <label className="small" htmlFor="de-dosya">Dosya</label>
        <select id="de-dosya" className="select" value={secilen} onChange={(e) => setSecilen(e.target.value)}>
          <option value="">Seçin ({dosyalar.length})</option>
          {dosyalar.map((d) => <option key={d.no} value={d.no}>{d.ad}</option>)}
        </select>
        <p className="small muted">Dosya yoksa önce açın (belgeden okunan bilgiler doldurulur, kontrol edin); sonra bu pencereden seçin. Belge, Drive’a kaydedince o dosyanın klasörüne gider.</p>
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => yeni.ac("Dosya", { on: bilgi() })}>Yeni dosya aç</button>
          <button type="button" className="btn" onClick={() => yeni.ac("Müvekkil", { on: bilgi() })}>Yeni müvekkil aç</button>
        </div>
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={!secilen}>Bu dosyaya ekle</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}

/**
 * After a paper is marked "Sunuldu": the file's open deadlines, each closable with one tap. Nothing is closed by itself.
 * Draws nothing (and says so to `onYok`) when the file has none.
 */
export function AcikSureOnerisi({ dosyaNo, gun, onKapat }: { dosyaNo: string; /** Today, YYYY-MM-DD. */ gun: string; onKapat: () => void }) {
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const komut = useKomut();
  const bulunan = okuma ? TURLER.flatMap((tur) => dosyaSatirlari(okuma, tur).map((satir) => ({ tur, satir }))).find((x) => x.satir.kayit === dosyaNo) : undefined;
  const tablo = sureTablosu(okuma);
  const acik = bulunan ? sureNolulari(sureGorunum(tablo, dosyaNo, gun, bulunan.satir.sureli ?? "", null, bulunan.tur).acik, tablo, dosyaNo).filter((s) => s.kayitNo) : [];
  if (acik.length === 0) return null;
  return (
    <Pencere baslik="Bu dosyada açık süre var" boyut="S" onKapat={onKapat} disKapatir={false}>
      <p className="small">Sunduğunuz belge bir süreyi karşılıyorsa tamamlandı olarak işaretleyin.</p>
      <ul>
        {acik.map((s) => (
          <li key={s.kayitNo} className="btn-row">
            <span className="small">{s.sonGun} · {s.baslik}</span>
            <button type="button" className="btn sm" disabled={komut.calisiyor} aria-label={`Tamamlandı: ${s.baslik}`} onClick={() => void komut.calistir("sureTamamla", { kayitNo: s.kayitNo }).then((y) => { if (alindi(y) && acik.length === 1) onKapat(); })}>Tamamlandı</button>
          </li>
        ))}
      </ul>
      <div className="btn-row"><button type="button" className="btn ghost" onClick={onKapat}>Kapat</button></div>
    </Pencere>
  );
}
