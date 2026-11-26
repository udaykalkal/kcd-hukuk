import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { Anahtar, Kart } from "../../ds";
import { apiEkle, profilGuncelle, profilleriYukle, type Hat, type Profil, type Tercih } from "./tercih";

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
