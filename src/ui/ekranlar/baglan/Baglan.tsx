import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { DosyaIcerik } from "../../../oturum/baglan";
import { useOturum } from "../../kancalar";

const DOSYA_AD: Record<string, string> = {
  muvekkil: "Müvekkiller",
  dosya: "Dosya listesi",
  durusma: "Duruşmalar",
  uygulama: "Uygulama kayıtları",
  gelir: "Gelir",
};

function dosyaAdi(rol: string): string {
  return DOSYA_AD[rol] ?? (rol.startsWith("masraf:") ? `Masraf ${rol.slice(7)}` : rol);
}

function satirSayisi(d: DosyaIcerik): number {
  return d.tablolar.reduce((n, t) => n + (t.okuma?.kayitlar.length ?? 0), 0);
}

/** One line per read file: its rows, or why it is blank. A failed file keeps its own "Yeniden dene" (K-029). */
function DosyaSatiri({ d, onYeniden }: { d: DosyaIcerik; onYeniden: () => void }) {
  const bos = d.hata !== null;
  return (
    <li className="set-row">
      <span className="set-n">{dosyaAdi(d.rol)}</span>
      {bos ? (
        <>
          <span className="set-status">{hataMetni(d.hata ?? "baglanti_yok", { rol: d.rol })}</span>
          <button type="button" className="btn ghost sm" onClick={onYeniden}>Yeniden dene</button>
        </>
      ) : (
        <span className="set-status">{satirSayisi(d)} satır · {d.tablolar.length} tablo</span>
      )}
    </li>
  );
}

/**
 * The connect panel (docs/spec/oturum.md §1): choose the connection file once, press «Tablolara bağlan», watch the
 * strip tick, then say who is at the keyboard. E-mail and password select the person; they do not authenticate.
 */
export function BaglanPaneli() {
  const o = useOturum();
  const [baglanti, setBaglanti] = useState("");
  const [eposta, setEposta] = useState("");
  const [sifre, setSifre] = useState("");
  const okunuyor = o.asama === "okunuyor";
  const m = o.magaza;

  if (!o.isaretci) {
    return (
      <section className="card" aria-label="Bağlantı dosyası">
        <div className="card-h"><h2 className="card-t">Bağlantı dosyasını seçin</h2></div>
        <div className="card-b">
          <p className="small muted">Bu bilgisayar bağlantı dosyasını henüz bilmiyor. Dosyanın bağlantısını yapıştırın.</p>
          <input className="input" aria-label="Bağlantı dosyası bağlantısı" placeholder="https://docs.google.com/spreadsheets/d/…" value={baglanti} onChange={(e) => setBaglanti(e.target.value)} />
          <button type="button" className="btn primary" onClick={() => void o.islem.dosyaSec(baglanti)}>Seç</button>
          {o.red ? <p role="alert" className="small bad">{hataMetni(o.red.kod, o.red.p)}</p> : null}
        </div>
      </section>
    );
  }

  return (
    <section className="card" aria-label="Tablolara bağlan">
      <div className="card-h">
        <h2 className="card-t">Tablolara bağlan</h2>
        <span className="grow" />
        <span className="small muted">Bağlantı dosyası …{o.isaretci.id.slice(-6)}</span>
      </div>
      <div className="card-b">
        <button type="button" className="btn primary" disabled={okunuyor} onClick={() => void o.islem.baglan()}>
          {m ? "Yeniden oku" : "Tablolara bağlan"}
        </button>
        {okunuyor ? <p role="status" className="small">Okunuyor · {o.ilerleme?.okunan ?? 0} / {o.ilerleme?.toplam || "—"}</p> : null}
        {o.asama === "ulasilamadi" ? <p role="alert" className="small bad">Tablolara ulaşılamadı. {o.red ? hataMetni(o.red.kod, o.red.p) : ""}</p> : null}
        {o.asama === "kaynak_yok" ? <p role="alert" className="small bad">{hataMetni("giris_yok")}</p> : null}
        {o.asama === "baglanti_hatali" ? (
          <p role="alert" className="small bad">Bağlantı dosyası okunamadı: {o.red ? hataMetni(o.red.kod, o.red.p) : ""}</p>
        ) : null}
        {m ? (
          <>
            <p role="status" className="small">Tablolara bağlı.</p>
            <ul className="set-list">
              {Object.values(m.dosyalar).map((d) => (
                <DosyaSatiri key={d.rol} d={d} onYeniden={() => void o.islem.baglan()} />
              ))}
            </ul>
            {m.sorunlar.length + m.baglantiSorunlari.length > 0 ? (
              <p className="small muted">{m.sorunlar.length + m.baglantiSorunlari.length} bulgu · Bugün ekranında karar bekleyenler arasında.</p>
            ) : null}
          </>
        ) : null}
        {m && !o.profil ? (
          <form
            aria-label="Kim çalışıyor"
            onSubmit={(e) => {
              e.preventDefault();
              void o.islem.kisiSec(eposta, sifre);
              setSifre("");
            }}
          >
            <h3>Kim çalışıyor?</h3>
            <p className="small muted">E-posta ve şifre yalnız kişiyi seçer; giriş sayılmaz.</p>
            <input className="input" type="email" autoComplete="off" aria-label="E-posta" placeholder="E-posta" value={eposta} onChange={(e) => setEposta(e.target.value)} />
            <input className="input" type="password" autoComplete="off" aria-label="Şifre" placeholder="Şifre" value={sifre} onChange={(e) => setSifre(e.target.value)} />
            <button type="submit" className="btn primary">Seç</button>
            {o.red ? <p role="alert" className="small bad">{hataMetni(o.red.kod, o.red.p)}</p> : null}
          </form>
        ) : null}
        {o.profil ? (
          <p className="small">
            Çalışan: <b>{o.profil.kisa}</b>{" "}
            <button type="button" className="btn ghost sm" onClick={() => void o.islem.profiliDegistir()}>Profili değiştir</button>
          </p>
        ) : null}
      </div>
    </section>
  );
}
