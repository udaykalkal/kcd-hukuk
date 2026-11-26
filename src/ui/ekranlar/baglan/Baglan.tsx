import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { SAHTE_YAPI } from "../../../cekirdek/yapi";
import type { DosyaIcerik } from "../../../oturum/baglan";
import { baglantiDurumu, raporMetni, SORUN_METNI, type Rapor } from "../../../oturum/durum";
import { Kart, Pencere } from "../../ds";
import { useOturum, useSorgu } from "../../kancalar";

const DOSYA_AD: Record<string, string> = {
  muvekkil: "Müvekkiller",
  dosya: "Dosya listesi",
  durusma: "Duruşmalar",
  uygulama: "Uygulama kayıtları",
  gelir: "Gelir",
};

/** A card lists at most this many lines on the page; the rest is one click away. */
const KART_SATIRI = 5;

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
export function KuruRapor({ r, baslik = "Veri bulguları" }: { r: Rapor; /** The card's own title, when the window around it already says "Veri bulguları". */ baslik?: string }) {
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
  const fazla = Math.max(0, r.sorunTurleri.length - KART_SATIRI) + Math.max(0, sorunlu.length - KART_SATIRI);
  return (
    <Kart
      baslik={baslik}
      etiket="Kuru bağlantı raporu"
      aciklama="Okunurken bulunan sorunların türü ve sayısı. Hücre değeri içermez; olduğu gibi destek ekibine gönderilebilir."
      durum={`${r.toplam.dosya} dosya · ${r.toplam.tablo} tablo · ${r.toplam.satir} satır · ${r.toplam.sorun} bulgu`}
      dugmeler={<button type="button" className="btn ghost" onClick={() => void kopyala()}>Raporu kopyala</button>}
    >
      {r.sorunTurleri.length === 0 ? <p className="small muted">Okumada sorun bulunmadı.</p> : (
        <ul className="set-list">
          {r.sorunTurleri.slice(0, KART_SATIRI).map((t) => (
            <li key={t.tur} className="set-row"><span className="set-n">{SORUN_METNI[t.tur] ?? t.tur}</span><span className="set-status">{t.sayi}</span></li>
          ))}
        </ul>
      )}
      {sorunlu.length > 0 ? (
        <ul className="set-list">
          {sorunlu.slice(0, KART_SATIRI).map((t) => (
            <li key={`${t.dosya}/${t.ad}`} className="set-row">
              <span className="set-n">{t.ad}</span>
              <span className="set-status">
                {[t.saltOkunur ? "yalnız okunur" : "", t.hata ? "bulunamadı" : "", t.eksikAlanlar.length ? `${t.eksikAlanlar.length} alan eksik` : "", t.bilinmeyenSutun ? `${t.bilinmeyenSutun} tanınmayan sütun` : ""].filter(Boolean).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {fazla > 0 ? <p className="small muted">{fazla} satır daha var; tamamı “Raporu kopyala” ile alınır.</p> : null}
      {r.taninmayan.length > 0 ? <p className="small">Tanınmayan ayar anahtarı: {r.taninmayan.join(", ")}</p> : null}
      {r.masrafRaporu ? <p className="small">Masraf defteri: {r.masrafRaporu.okunan} satır · {r.masrafRaporu.emekli} emekli · {r.masrafRaporu.numarasiz} numarasız</p> : null}
      {kopyalandi === true ? <span role="status" className="small">Kopyalandı.</span> : null}
      {kopyalandi === false ? <span role="alert" className="small bad">Kopyalanamadı; rapor ekranda.</span> : null}
    </Kart>
  );
}

/**
 * The connect cards: the relay names the office, so there is nothing to type; press «Bağlan», watch the strip tick,
 * then (fake build only) say who is at the keyboard. E-mail and password select the person; they do not authenticate.
 */
export function BaglanPaneli() {
  const o = useOturum();
  const [eposta, setEposta] = useState("");
  const [sifre, setSifre] = useState("");
  const [tumu, setTumu] = useState(false);
  const okunuyor = o.asama === "okunuyor";
  const m = o.magaza;
  const rapor = useSorgu(DURUM);

  if (!o.isaretci) {
    return (
      <Kart baslik="Büro kayıtları" aciklama="Bu adreste büronun kayıtlarına ulaşılamıyor. Programı büronun kendi adresinden açıp Google ile giriş yapın.">
        {o.red ? <p role="alert" className="small bad">{hataMetni(o.red.kod, o.red.p)}</p> : null}
      </Kart>
    );
  }

  // a failed file comes first so it is not hidden behind the fifth line
  const dosyalar = m ? Object.values(m.dosyalar).sort((a, b) => Number(b.hata !== null) - Number(a.hata !== null)) : [];
  const gorunen = dosyalar.slice(0, KART_SATIRI);
  const toplamSatir = dosyalar.reduce((n, d) => n + satirSayisi(d), 0);
  const yeniden = () => void o.islem.baglan();

  return (
    <>
      <Kart
        baslik="Büro kayıtları"
        aciklama="Büronun kayıtlarını okur; okumak hiçbir şeyi değiştirmez."
        dugmeler={
          <>
            <button type="button" className={m ? "btn" : "btn primary"} disabled={okunuyor} onClick={() => void o.islem.baglan()}>
              {m ? "Yeniden oku" : "Bağlan"}
            </button>
            {dosyalar.length > KART_SATIRI ? <button type="button" className="btn ghost" onClick={() => setTumu(true)}>Tüm bölümler ({dosyalar.length})</button> : null}
          </>
        }
      >
        {okunuyor ? <p role="status" className="small">Okunuyor · {o.ilerleme?.okunan ?? 0} / {o.ilerleme?.toplam || "—"}</p> : null}
        {o.asama === "ulasilamadi" ? <p role="alert" className="small bad">Büro kayıtlarına ulaşılamadı. {o.red ? hataMetni(o.red.kod, o.red.p) : ""}</p> : null}
        {o.asama === "kaynak_yok" ? <p role="alert" className="small bad">{hataMetni("giris_yok")}</p> : null}
        {o.asama === "baglanti_hatali" ? (
          <p role="alert" className="small bad">Büro ayarları okunamadı: {o.red ? hataMetni(o.red.kod, o.red.p) : ""}</p>
        ) : null}
        {m ? (
          <>
            <p role="status" className="small">Kayıtlara bağlı.</p>
            <p className="small muted">{dosyalar.length} bölüm · {toplamSatir} satır</p>
            <ul className="set-list">
              {gorunen.map((d) => (
                <DosyaSatiri key={d.rol} d={d} onYeniden={yeniden} />
              ))}
            </ul>
          </>
        ) : null}
      </Kart>
      {m ? <KuruRapor r={rapor} /> : null}
      {SAHTE_YAPI && m && !o.profil ? (
        <Kart baslik="Kim çalışıyor?" etiket="Kim çalışıyor" aciklama="E-posta ve şifre yalnız kişiyi seçer; giriş sayılmaz.">
          <form
            aria-label="Kim çalışıyor"
            onSubmit={(e) => {
              e.preventDefault();
              void o.islem.kisiSec(eposta, sifre);
              setSifre("");
            }}
          >
            <input className="input" type="email" autoComplete="off" aria-label="E-posta" placeholder="E-posta" value={eposta} onChange={(e) => setEposta(e.target.value)} />
            <input className="input" type="password" autoComplete="off" aria-label="Şifre" placeholder="Şifre" value={sifre} onChange={(e) => setSifre(e.target.value)} />
            <button type="submit" className="btn primary">Seç</button>
            {o.red ? <p role="alert" className="small bad">{hataMetni(o.red.kod, o.red.p)}</p> : null}
          </form>
        </Kart>
      ) : null}
      {o.profil ? (
        <Kart baslik="Çalışan" aciklama="Bu bilgisayarda kimin adına yazıldığı." dugmeler={<button type="button" className="btn ghost" onClick={() => void o.islem.profiliDegistir()}>Profili değiştir</button>}>
          <p className="small">Çalışan: <b>{o.profil.kisa}</b></p>
        </Kart>
      ) : null}
      {tumu ? (
        <Pencere baslik="Okunan kayıtlar" boyut="M" onKapat={() => setTumu(false)}>
          <ul className="set-list ayar-pencere-liste">
            {dosyalar.map((d) => (
              <DosyaSatiri key={d.rol} d={d} onYeniden={yeniden} />
            ))}
          </ul>
        </Pencere>
      ) : null}
    </>
  );
}
