import { useState, useSyncExternalStore } from "react";
import { dosyaGorevleri, dosyaNotlari } from "../../../alan/kayit/sorgular";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { useKomut, useOturum } from "../../kancalar";
import { kayitSatiri } from "../../kayitDurumu";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { isTaslakDinle, isTaslakSurum, yerelGorevEkle, yerelGorevler, yerelNotEkle, yerelNotlar } from "./isTaslak";

const KAPALI = kayitSatiri({ tur: "kapali" });

export function IsBlok({ dosyaNo, okuma, simdi }: { dosyaNo: string; okuma: OfisIzgara | null; simdi?: Date }) {
  const surum = useSyncExternalStore(isTaslakDinle, isTaslakSurum, isTaslakSurum);
  const o = useOturum();
  const komut = useKomut();
  const yazabilir = o.magaza !== null && o.profil !== null;
  const [gorev, setGorev] = useState("");
  const [not, setNot] = useState("");
  const okunanGorev = dosyaGorevleri(okuma?.gorevler, dosyaNo, okuma?.emekli);
  const okunanNot = dosyaNotlari(okuma?.notlar, dosyaNo, okuma?.emekli);
  const yerelG = yerelGorevler(dosyaNo);
  const yerelN = yerelNotlar(dosyaNo);
  void surum;

  return (
    <div>
      {yazabilir ? null : <p role="status">{KAPALI}</p>}
      <section aria-label="Görev">
        <h3 className="card-t">Görev</h3>
        {okunanGorev.length === 0 && yerelG.length === 0 ? <p>Bu okumada görev satırı yok.</p> : null}
        <ul className="rows">
          {okunanGorev.map((s) => (
            <li key={s.kayit} className={`row ke-satir${/^(tamam|yapıld|iptal)/i.test(s.durum.trim().toLocaleLowerCase("tr")) ? " ke-bitti-satir" : ""}`}>
              <span className="num">{s.kayit}</span>
              <span className="ke-baslik">{s.gorev}{s.tamamlanma ? <span className="small muted"> · tamamlandı {s.tamamlanma}</span> : null}</span>
              <KayitEylemleri tur={s.tur === "Toplantı" ? "toplanti" : "gorev"} kayitNo={s.kayit} baslik={s.gorev} dosya={dosyaNo} durum={s.durum} simdi={simdi} />
            </li>
          ))}
          {yerelG.map((s) => (
            <li key={s.id} className="row"><span>{s.metin}</span>{yazabilir ? null : <span className="small">{KAPALI}</span>}</li>
          ))}
        </ul>
        <div className="btn-row">
          <label className="sr-only" htmlFor="is-gorev">Görev</label>
          <input id="is-gorev" className="input" value={gorev} onChange={(e) => setGorev(e.target.value)} />
          <button
            type="button"
            className="btn sm"
            disabled={komut.calisiyor}
            onClick={() => {
              if (!yazabilir) {
                yerelGorevEkle(dosyaNo, gorev);
                setGorev("");
                return;
              }
              void komut.calistir("gorevEkle", { is: gorev, dosya: dosyaNo }).then((y) => {
                if (y && y.yanit.durum !== "reddedildi") setGorev("");
              });
            }}
          >
            {yazabilir ? "Görevi ekle" : "Görevi tut"}
          </button>
        </div>
      </section>
      <section aria-label="Not">
        <h3 className="card-t">Not</h3>
        {okunanNot.length === 0 && yerelN.length === 0 ? <p>Bu okumada not satırı yok.</p> : null}
        <ul className="rows">
          {okunanNot.map((s) => (
            <li key={s.kayit} className="row ke-satir">
              <span className="num">{s.kayit}</span>
              <span className="ke-baslik">{s.metin}</span>
              <KayitEylemleri tur="not" kayitNo={s.kayit} baslik={s.metin.slice(0, 40)} dosya={dosyaNo} simdi={simdi} />
            </li>
          ))}
          {yerelN.map((s) => (
            <li key={s.id} className="row"><span>{s.metin}</span>{yazabilir ? null : <span className="small">{KAPALI}</span>}</li>
          ))}
        </ul>
        <div className="btn-row">
          <label className="sr-only" htmlFor="is-not">Not</label>
          <input id="is-not" className="input" value={not} onChange={(e) => setNot(e.target.value)} />
          <button
            type="button"
            className="btn sm"
            disabled={komut.calisiyor}
            onClick={() => {
              if (!yazabilir) {
                yerelNotEkle(dosyaNo, not);
                setNot("");
                return;
              }
              void komut.calistir("notEkle", { dosya: dosyaNo, metin: not }).then((y) => {
                if (y && y.yanit.durum !== "reddedildi") setNot("");
              });
            }}
          >
            {yazabilir ? "Notu ekle" : "Notu tut"}
          </button>
        </div>
      </section>
    </div>
  );
}
