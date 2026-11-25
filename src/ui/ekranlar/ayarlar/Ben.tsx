import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { Ikon } from "../../app/Ikon";
import { YOGUNLUKLAR } from "../../../cekirdek/boyut";
import { Kart, useYogunluk } from "../../ds";
import { useOturum } from "../../kancalar";
import { taslaklariTemizle } from "../belge/taslakDurum";
import { PALETLER, apiEkle, profilGuncelle, profilleriYukle, type Hat, type Profil, type Tercih } from "./tercih";

const TEMALAR = [
  ["acik", "Açık", "sun"],
  ["koyu", "Koyu", "moon"],
  ["sistem", "Sistem", "monitor"],
] as const;

/** The group "Ben": who is at the keyboard, the look of the page and this device's lock time. */
export function Ben({ tercih, onTercih }: { tercih: Tercih; onTercih: (t: Tercih) => void }) {
  const oturum = useOturum();
  const hesap = oturum.kimlikli ? `${oturum.profil?.eposta ?? "Google hesabı"} · Google ile giriş` : tercih.kisi ? `${tercih.kisi} e-posta ve şifre ile açık. PIN sorulmaz.` : "Giriş e-posta ve şifredir. PIN sorulmaz.";
  const [yogunluk, yogunlukKoy] = useYogunluk();
  const tema = TEMALAR.find(([id]) => id === tercih.tema)?.[1] ?? "";
  return (
    <>
      <Kart
        baslik="Profil"
        aciklama="Bu bilgisayarda kimin çalıştığı ve hangi hesapla girildiği."
        durum={oturum.profil ? <>Çalışan: <b>{oturum.profil.kisa}</b> · {hesap}</> : `Kimin çalıştığı seçilmedi (Veri › Tablolara bağlan). ${hesap}`}
        dugmeler={
          <>
            {oturum.profil ? <button type="button" className="btn" onClick={() => void oturum.islem.profiliDegistir()}>Profili değiştir</button> : null}
            <button type="button" className="btn ghost" onClick={() => { void oturum.islem.cikisYap().then((tamam) => { if (!tamam) return; taslaklariTemizle(); onTercih({ ...tercih, giris: "sor", kisi: "" }); if (oturum.cikisAdresi) location.assign(oturum.cikisAdresi); }); }}>Çıkış</button>
          </>
        }
      />
      <Kart baslik="Tema" aciklama="Sistem, cihazın açık veya koyu ayarını izler." durum={`Seçili: ${tema}`}>
        <div className="seg" role="group" aria-label="Tema">
          {TEMALAR.map(([id, ad, ikon]) => (
            <button key={id} type="button" aria-pressed={tercih.tema === id} onClick={() => onTercih({ ...tercih, tema: id })}>
              <Ikon ad={ikon} sm />
              {ad}
            </button>
          ))}
        </div>
      </Kart>
      <Kart baslik="Görünüm" aciklama="Uygulamanın renk ailesi. Dördü yalnızca Apple'ın sistem renklerinden kurulur. Açık, koyu ve sistem ayarı yukarıdaki Tema'dan gelir." durum={`Seçili: ${PALETLER.find((p) => p.id === tercih.palet)?.ad ?? ""}`}>
        <div className="palet-sec" role="group" aria-label="Görünüm">
          {PALETLER.map((p) => (
            <button key={p.id} type="button" aria-pressed={tercih.palet === p.id} onClick={() => onTercih({ ...tercih, palet: p.id })}>
              <span className="palet-onizle" data-palet={p.id} aria-hidden="true">
                <span className="rayi" />
                <span className="sayfa">
                  <span className="kart">
                    {(["deniz", "kiremit", "kum", "gok", "gul"] as const).map((t) => (
                      <span key={t} className="nokta" style={{ background: `var(--ton-${t}-fill)` }} />
                    ))}
                    <span className="dugme" />
                  </span>
                </span>
              </span>
              <span className="ad">{p.ad}</span>
              <span className="not">{p.not}</span>
            </button>
          ))}
        </div>
      </Kart>
      <Kart baslik="Satır yüksekliği" aciklama="Tüm tablo ve listelerde satırların ne kadar sıkışık olduğu. Bu cihazda saklanır." durum={`Seçili: ${YOGUNLUKLAR.find((y) => y.id === yogunluk)?.ad ?? ""} (${YOGUNLUKLAR.find((y) => y.id === yogunluk)?.px ?? 0} px)`}>
        <div className="seg" role="group" aria-label="Satır yüksekliği">
          {YOGUNLUKLAR.map((y) => (
            <button key={y.id} type="button" aria-pressed={yogunluk === y.id} onClick={() => yogunlukKoy(y.id)}>
              {y.ad}
            </button>
          ))}
        </div>
      </Kart>
      <Kart baslik="Bu cihaz" aciklama="Ekran bir süre kullanılmayınca kapanır. Büro bağlanınca ofisin süresi bunu değiştirir." durum={`Ekran ${tercih.kilit} dakika sonra kapanır.`}>
        <div className="seg" role="group" aria-label="Kilit süresi">
          {[5, 15, 60].map((n) => (
            <button key={n} type="button" aria-pressed={tercih.kilit === n} onClick={() => onTercih({ ...tercih, kilit: n })}>
              {n} dk
            </button>
          ))}
        </div>
      </Kart>
    </>
  );
}

/** The model and key choice of a device that has no office sign-in: the keys live in this browser. */
export function Zeka({ tercih, claude, onTercih, onAnahtar }: { tercih: Tercih; claude: boolean; onTercih: (t: Tercih) => void; onAnahtar: (varMi: boolean) => void }) {
  const [ad, setAd] = useState("");
  const [anahtar, setAnahtar] = useState("");
  const [deneme, setDeneme] = useState(false);
  const [uyari, setUyari] = useState("");
  const profil: Profil | undefined = tercih.kisi ? profilleriYukle().find((p) => p.id === tercih.kisi) : undefined;
  const hat: Hat = deneme ? "deneme" : "ofis";

  function sec(giris: Tercih["giris"], saglayici: string) {
    onTercih({ ...tercih, giris, saglayici });
  }

  function ekle() {
    if (!profil) {
      setUyari("Önce hesapla giriş yapın.");
      return;
    }
    const sonuc = apiEkle(profil, ad, anahtar, hat);
    if (!sonuc.ok) {
      setUyari(hataMetni(sonuc.kod, sonuc.p));
      return;
    }
    profilGuncelle(sonuc.deger);
    setAnahtar("");
    setUyari("");
    onAnahtar(true);
    onTercih({ ...tercih, saglayici: sonuc.deger.apiler.at(-1)?.saglayici ?? ad.trim(), giris: hat === "deneme" ? "deneme" : "anahtar" });
  }

  return (
    <>
      <Kart
        baslik="Çalışan model"
        aciklama={claude ? "Bu sayfa Claude içinde açık. Model, Claude’un hesabıdır." : "Claude sayfası, bu dosya Claude içinde açılınca seçilir. Bu pencereden Claude başlatılmaz."}
        durum={profil ? `Bu kişi: ${profil.id}` : "Hesap açık değil. Anahtar bir kişiye yazılır."}
      >
        <div className="seg" role="group" aria-label="Çalışan model">
          <button type="button" aria-pressed={tercih.giris === "agentsiz"} onClick={() => sec("agentsiz", tercih.saglayici)}>Yok</button>
          <button type="button" aria-pressed={tercih.giris === "claude"} disabled={!claude} title={claude ? "Claude’un hesabı" : "Bu pencere Claude içinde değil."} onClick={() => sec("claude", "claude")}>Claude sayfası</button>
          {profil?.apiler.map((a) => (
            <button key={`${a.hat}-${a.saglayici}`} type="button" aria-pressed={(a.hat === "deneme" ? tercih.giris === "deneme" : tercih.giris === "anahtar") && tercih.saglayici === a.saglayici} onClick={() => sec(a.hat === "deneme" ? "deneme" : "anahtar", a.saglayici)}>
              {a.saglayici}{a.hat === "deneme" ? " · deneme" : ""}
            </button>
          ))}
        </div>
      </Kart>
      <Kart
        baslik="Yeni anahtar"
        aciklama="Sağlayıcı herhangi bir ad. İşaretli (deneme) anahtara müvekkil metni gitmez."
        durum={uyari || undefined}
        dugmeler={
          <>
            <button type="button" className="btn" aria-pressed={deneme} onClick={() => setDeneme((v) => !v)}>{deneme ? "Deneme" : "Büro hattı"}</button>
            <button type="button" className="btn primary" onClick={ekle}>Ekle</button>
          </>
        }
      >
        <input className="input" aria-label="Sağlayıcı" placeholder="Sağlayıcı" value={ad} onChange={(e) => setAd(e.target.value)} />
        <input className="input" type="password" autoComplete="off" aria-label="Anahtar" placeholder="Anahtar" value={anahtar} onChange={(e) => setAnahtar(e.target.value)} />
      </Kart>
    </>
  );
}
