import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { DosyaIcerik } from "../../../oturum/baglan";
import { baglantiDurumu, raporMetni, SORUN_METNI, type Rapor } from "../../../oturum/durum";
import { useOturum, useSorgu } from "../../kancalar";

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

const DURUM = (m: Parameters<typeof baglantiDurumu>[0]) => baglantiDurumu(m);

/**
 * The dry-connect report: what bound, how many rows, and the kinds and counts of problems. No cell values: the tabs
 * hold names and amounts, so this can be read aloud or sent to support as it is.
 */
function KuruRapor({ r }: { r: Rapor }) {
  const [kopyalandi, setKopyalandi] = useState<null | boolean>(null);
  const sorunlu = r.tablolar.filter((t) => t.saltOkunur || t.hata || t.eksikAlanlar.length > 0 || t.bilinmeyenSutun > 0);
  async function kopyala() {
    try {
      await navigator.clipboard.writeText(raporMetni(r));
      setKopyalandi(true);
    } catch {
      setKopyalandi(false);
    }
  }
  return (
    <section aria-label="Kuru bağlantı raporu">
      <h3>Kuru bağlantı raporu</h3>
      <p className="small">{r.toplam.dosya} dosya · {r.toplam.tablo} tablo · {r.toplam.satir} satır · {r.toplam.sorun} bulgu</p>
      {r.sorunTurleri.length === 0 ? <p className="small muted">Okumada sorun bulunmadı.</p> : (
        <ul className="set-list">
          {r.sorunTurleri.map((t) => (
            <li key={t.tur} className="set-row"><span className="set-n">{SORUN_METNI[t.tur] ?? t.tur}</span><span className="set-status">{t.sayi}</span></li>
          ))}
        </ul>
      )}
      {sorunlu.length > 0 ? (
        <ul className="set-list">
          {sorunlu.map((t) => (
            <li key={`${t.dosya}/${t.ad}`} className="set-row">
              <span className="set-n">{t.ad}</span>
              <span className="set-status">
                {[t.saltOkunur ? "yalnız okunur" : "", t.hata ? "bulunamadı" : "", t.eksikAlanlar.length ? `${t.eksikAlanlar.length} alan eksik` : "", t.bilinmeyenSutun ? `${t.bilinmeyenSutun} tanınmayan sütun` : ""].filter(Boolean).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {r.taninmayan.length > 0 ? <p className="small">Tanınmayan ayar anahtarı: {r.taninmayan.join(", ")}</p> : null}
      {r.masrafRaporu ? <p className="small">Masraf defteri: {r.masrafRaporu.okunan} satır · {r.masrafRaporu.emekli} emekli · {r.masrafRaporu.numarasiz} numarasız</p> : null}
      <button type="button" className="btn ghost sm" onClick={() => void kopyala()}>Raporu kopyala</button>
      {kopyalandi === true ? <span role="status" className="small"> Kopyalandı.</span> : null}
      {kopyalandi === false ? <span role="alert" className="small bad"> Kopyalanamadı; rapor ekranda.</span> : null}
    </section>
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
  const rapor = useSorgu(DURUM);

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
            <KuruRapor r={rapor} />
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
