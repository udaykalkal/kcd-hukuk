import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { Ikon } from "../../app/Ikon";
import { YOGUNLUKLAR } from "../../../cekirdek/boyut";
import { Anahtar, Kapsul, Kart, Pencere, useYogunluk } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { KisiAvatar } from "../../app/KisiAvatar";
import { FotoPenceresi } from "./FotoPenceresi";
import { cikisYapVeGit } from "../../../oturum/cikisIstegi";
import { anahtarDeposu } from "../../../cekirdek/sifreli";
import { cihazTemizle, cikisTemizligi, ortakMi, ortakYaz } from "../../../oturum/ortakBilgisayar";
import { taslakNotu, taslakSaklamayiSil, taslakYazmaBekle, taslaklariTemizle } from "../belge/taslakDurum";
import { PALETLER, apiEkle, profilGuncelle, profilleriYukle, type Hat, type Profil, type Tercih } from "./tercih";

const TEMALAR = [
  ["acik", "Açık", "sun"],
  ["koyu", "Koyu", "moon"],
  ["sistem", "Sistem", "monitor"],
] as const;

/** The group "Ben": who is at the keyboard, the look of the page and this device's lock time. */
export function Ben({ tercih, onTercih }: { tercih: Tercih; onTercih: (t: Tercih) => void }) {
  const oturum = useOturum();
  const hesap = oturum.kimlikli ? `${oturum.profil?.eposta ?? "Google hesabı"} · Google ile giriş` : tercih.kisi ? `${tercih.kisi} e-posta ve şifre ile açık.` : "Giriş e-posta ve şifredir.";
  const [yogunluk, yogunlukKoy] = useYogunluk();
  const [cikisNotu, cikisNotuKoy] = useState("");
  const [silSor, silSorKoy] = useState(false);
  const [silindi, silindiKoy] = useState(false);
  const [ortak, ortakKoy] = useState(() => (typeof localStorage === "undefined" ? false : ortakMi(localStorage)));

  /** Çıkış: the session lets go, the drafts are written (encrypted) or, on a shared computer, everything the page stored is wiped. */
  async function cikis() {
    const tamam = await oturum.islem.cikisYap();
    if (!tamam) return;
    taslaklariTemizle();
    await taslakYazmaBekle();
    if (typeof localStorage !== "undefined") {
      if (ortakMi(localStorage)) {
        cihazTemizle(localStorage);
        await anahtarDeposu()?.hepsiniSil();
      } else cikisTemizligi(localStorage);
    }
    onTercih({ ...tercih, giris: "sor", kisi: "" });
    const adres = oturum.cikisAdresi;
    const not = taslakNotu();
    if (not) cikisNotuKoy(not);
    if (adres) {
      if (not) setTimeout(() => void cikisYapVeGit(adres, (x) => location.assign(x)), 2500);
      else void cikisYapVeGit(adres, (x) => location.assign(x));
    }
  }

  const tema = TEMALAR.find(([id]) => id === tercih.tema)?.[1] ?? "";
  const komut = useKomut();
  const [fotoAcik, fotoAcikKoy] = useState(false);
  const kisa = oturum.profil?.kisa ?? "";
  const ownFoto = oturum.magaza?.baglanti?.ekip.find((e) => e.kisa === kisa)?.foto ?? "";
  return (
    <>
      <Kart
        baslik="Profil"
        aciklama="Bu bilgisayarda kimin çalıştığı ve hangi hesapla girildiği. Taslaklarınız bu cihazda sizin için saklanır."
        durum={cikisNotu ? cikisNotu : oturum.profil ? <>Çalışan: <b>{oturum.profil.kisa}</b> · {hesap}</> : `Kimin çalıştığı seçilmedi (Veri bölümünden bağlanın). ${hesap}`}
        dugmeler={
          <>
            {kisa ? <button type="button" className="btn" onClick={() => fotoAcikKoy(true)}>Fotoğrafı değiştir</button> : null}
            {kisa && ownFoto ? <button type="button" className="btn ghost" disabled={komut.calisiyor} onClick={() => void komut.calistir("ekipFoto", { kisaAd: kisa, foto: "" })}>Varsayılana dön</button> : null}
            {oturum.profil ? <button type="button" className="btn" onClick={() => void oturum.islem.profiliDegistir()}>Profili değiştir</button> : null}
            <button type="button" className="btn ghost" onClick={() => void cikis()}>Çıkış</button>
          </>
        }
      >
        {kisa ? (
          <div className="ben-foto">
            <KisiAvatar kisi={kisa} boyut="lg" />
            <span className="small muted">{ownFoto ? "Kendi fotoğrafınız kullanılıyor." : "Varsayılan görünüm kullanılıyor."} Dosya, müvekkil, duruşma ve süre gibi yerlerde adınızın yanında görünür; ofisteki herkes görür.</span>
          </div>
        ) : null}
      </Kart>
      {fotoAcik ? <FotoPenceresi kisa={kisa} onKapat={() => fotoAcikKoy(false)} /> : null}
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
      <Kart baslik="Görünüm" aciklama="Uygulamanın renk ailesi. Dördü yalnızca Apple'ın sistem renklerinden kurulur. Açık, koyu ve sistem ayarı yukarıdaki Tema'dan gelir.">
        <div className="palet-sec" role="group" aria-label="Görünüm">
          {PALETLER.map((p) => (
            <button key={p.id} type="button" data-palet={p.id} aria-pressed={tercih.palet === p.id} onClick={() => onTercih({ ...tercih, palet: p.id })}>
              <span className="palet-onizle" aria-hidden="true">
                <span className="rayi" />
                <span className="cizgiler"><span /><span /><span /></span>
              </span>
              <span className="palet-ad">
                <span className="ad">{p.ad}</span>
                {tercih.palet === p.id ? <Kapsul ton="accent">Seçili</Kapsul> : null}
              </span>
              <span className="noktalar" aria-hidden="true">
                {(["deniz", "kiremit", "kum", "gok", "gul"] as const).map((t) => (
                  <span key={t} className="nokta" style={{ background: `var(--ton-${t}-fill)` }} />
                ))}
              </span>
            </button>
          ))}
        </div>
      </Kart>
      <Kart baslik="Satır yüksekliği" aciklama="Listelerde ve tablolarda satırların ne kadar yer kapladığı. Sıkı daha çok satır sığdırır, Geniş daha rahat okutur. Bu cihazda saklanır.">
        <div className="seg" role="group" aria-label="Satır yüksekliği">
          {YOGUNLUKLAR.map((y) => (
            <button key={y.id} type="button" aria-pressed={yogunluk === y.id} onClick={() => yogunlukKoy(y.id)}>
              {y.ad}
            </button>
          ))}
        </div>
      </Kart>
      <Kart
        baslik="Bu cihaz"
        aciklama="Ekran bir süre kullanılmayınca kapanır. Büro bağlanınca ofisin süresi bunu değiştirir. Kaydedilmemiş taslaklarınız çıkışta bu cihazda yalnız sizin için saklanır, 30 gün sonra silinir; başka bir yere gönderilmez."
        durum={silindi ? "Taslaklarınızın bu cihazdaki kopyaları silindi. Drive dosyalarına dokunulmadı." : `Ekran ${tercih.kilit} dakika sonra kapanır.`}
        dugmeler={<button type="button" className="btn ghost" onClick={() => silSorKoy(true)}>Taslaklarımı bu cihazdan sil</button>}
      >
        <div className="seg" role="group" aria-label="Kilit süresi">
          {[5, 15, 60].map((n) => (
            <button key={n} type="button" aria-pressed={tercih.kilit === n} onClick={() => onTercih({ ...tercih, kilit: n })}>
              {n} dk
            </button>
          ))}
        </div>
        <Anahtar
          etiket="Ortak bilgisayar"
          aciklama="Açıkken bu bilgisayarda hiçbir taslak ya da bekleyen değişiklik saklanmaz ve çıkışta bu sayfanın sakladığı her şey silinir. Ortak kullanılan bir bilgisayardaysanız açın."
          acik={ortak}
          onDegis={(a) => { if (ortakYaz(typeof localStorage === "undefined" ? null : localStorage, a)) ortakKoy(a); }}
        />
      </Kart>
      {silSor ? (
        <Pencere
          baslik="Taslaklarımı bu cihazdan sil"
          boyut="S"
          disKapatir={false}
          onKapat={() => silSorKoy(false)}
          alt={
            <>
              <button type="button" className="btn ghost" onClick={() => silSorKoy(false)}>Vazgeç</button>
              <button type="button" className="btn" onClick={() => { void taslakSaklamayiSil(); silindiKoy(true); silSorKoy(false); }}>Sil</button>
            </>
          }
        >
          <p>Kaydedilmemiş taslaklarınızın bu cihazdaki kopyaları silinir ve geri getirilemez. Drive&apos;a kaydedilmiş belgeler ve başka kişilerin taslakları etkilenmez.</p>
        </Pencere>
      ) : null}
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
        aciklama="Sağlayıcı herhangi bir ad. Deneme anahtarına müvekkil metni gitmez."
        durum={uyari || undefined}
        dugmeler={
          <>
            <button type="button" className="btn primary" onClick={ekle}>Ekle</button>
          </>
        }
      >
        <input className="input" aria-label="Sağlayıcı" placeholder="Sağlayıcı" value={ad} onChange={(e) => setAd(e.target.value)} />
        <input className="input" type="password" autoComplete="off" aria-label="Anahtar" placeholder="Anahtar" value={anahtar} onChange={(e) => setAnahtar(e.target.value)} />
        <Anahtar etiket="Deneme anahtarı" acik={deneme} onDegis={setDeneme} />
      </Kart>
    </>
  );
}
