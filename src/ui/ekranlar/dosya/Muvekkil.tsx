import { useState } from "react";
import { useKomut, useOturum } from "../../kancalar";
import { NedenFormu } from "./NedenFormu";
import { KlasoruSimdiAc } from "./KlasoruSimdiAc";
import { muvekkilBul, pasifMi, muvekkilinDosyalari, type OfisIzgara } from "../../../alan/dosya/sorgular";

export function MuvekkilSayfa({ no, okuma }: { no: string; okuma: OfisIzgara | null }) {
  const m = muvekkilBul(okuma, no);
  const o = useOturum();
  const komut = useKomut();
  const [form, setForm] = useState(false);
  if (!m) {
    return (
      <div className="page">
        <div className="empty">
          <h3>Kayıt bulunamadı</h3>
          <a className="btn" href="#dosyalar">Dosyalara dön</a>
        </div>
      </div>
    );
  }
  const dosyalar = muvekkilinDosyalari(okuma, m.kayit ?? no);
  const yazabilir = o.magaza !== null && o.profil !== null;
  return (
    <div className="page muv-page">
      {form ? (
        <NedenFormu
          baslik="Müvekkili pasif yap"
          dugme="Pasif yap"
          mesgul={komut.calisiyor}
          onGonder={async (neden) => {
            const y = await komut.calistir("muvekkilPasifYap", { m: m.kayit ?? no, neden });
            return y !== null && y.yanit.durum !== "reddedildi";
          }}
          onKapat={() => setForm(false)}
        />
      ) : null}
      <div className="dh-row">
        <div className="dh">
          <div className="dh-crumb small muted"><a href="#dosyalar">Dosyalar</a> · {m.tur || "Müvekkil"}</div>
          <h2 className="dh-title serif">{m.ad}</h2>
          <div className="dh-chips">
            {m.buro ? <span className="chip">{m.buro}</span> : null}
            {m.durum ? <span className="chip">{m.durum}</span> : null}
            {m.sorumlu ? <span className="chip">{m.sorumlu}</span> : null}
          </div>
        </div>
        <div className="dh-tools">
          <button type="button" className="btn" disabled title="Yazma kapalı.">Tahsilat ekle</button>
          <button type="button" className="btn" disabled title="Yazma kapalı.">Yeni dosya</button>
          {pasifMi(m.durum ?? "") ? (
            <button type="button" className="btn" disabled={!yazabilir || komut.calisiyor} title={yazabilir ? undefined : "Önce tablolara bağlanın ve kim olduğunuzu seçin."} onClick={() => void komut.calistir("muvekkilAktifYap", { m: m.kayit ?? no, neden: "" })}>Aktif yap</button>
          ) : (
            <button type="button" className="btn" disabled={!yazabilir} title={yazabilir ? undefined : "Önce tablolara bağlanın ve kim olduğunuzu seçin."} onClick={() => setForm(true)}>Pasif yap</button>
          )}
        </div>
      </div>
      <div className="muv-cols">
        <section className="card">
          <div className="card-h"><h3 className="card-t">İletişim</h3></div>
          <div className="card-b">
            <dl className="kv">
              <dt>Telefon</dt><dd className="num">{m.telefon ?? ""}</dd>
              <dt>E-posta</dt><dd>{m.eposta ?? ""}</dd>
              <dt>Adres</dt><dd>{m.adres ?? ""}</dd>
              <dt>Vergi no</dt><dd className="num">{m.vergi ?? ""}</dd>
              <dt>Drive klasörü</dt><dd>{m.drive ? m.drive : <KlasoruSimdiAc muvekkil={m.kayit ?? no} />}</dd>
            </dl>
          </div>
        </section>
        <section className="card">
          <div className="card-h"><h3 className="card-t">Notlar</h3></div>
          <div className="card-b"><p>{m.not || "Not yok."}</p></div>
        </section>
      </div>
      <section style={{ marginTop: 16 }}>
        <div className="bel-sub"><h3 className="card-t">Dosyalar<span className="count">{dosyalar.length}</span></h3></div>
        <ul className="rows">
          {dosyalar.map(({ satir }) => (
            <li key={satir.kayit} className="row">
              <span className="main">
                <a className="t" href={`#dosyalar?k=${encodeURIComponent(satir.kayit ?? "")}`}>{satir.konu || satir.kayit}</a>
                <span className="s num">{satir.kayit} · {satir.esas}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
