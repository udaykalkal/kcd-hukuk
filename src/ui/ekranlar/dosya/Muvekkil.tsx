import { muvekkilBul, muvekkilinDosyalari, type OfisIzgara } from "../../../alan/dosya/sorgular";

export function MuvekkilSayfa({ no, okuma }: { no: string; okuma: OfisIzgara | null }) {
  const m = muvekkilBul(okuma, no);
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
  return (
    <div className="page muv-page">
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
              <dt>Drive klasörü</dt><dd>{m.drive ?? ""}</dd>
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
