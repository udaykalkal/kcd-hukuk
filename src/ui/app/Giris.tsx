import { useState } from "react";
import { hataMetni } from "../../cekirdek/hata";
import { profilGiris, profilleriKaydet, profilleriYukle, type Giris, type Tercih } from "../ekranlar/ayarlar/tercih";

export function GirisEkrani({
  tercih,
  claude,
  onTercih,
  onAnahtar,
}: {
  tercih: Tercih;
  claude: boolean;
  onTercih: (sonraki: Tercih) => void;
  onAnahtar: (varMi: boolean) => void;
}) {
  const [eposta, setEposta] = useState("");
  const [sifre, setSifre] = useState("");
  const [uyari, setUyari] = useState("");

  function sec(giris: Giris) {
    onTercih({ ...tercih, giris, kisi: "" });
  }

  function girisYap() {
    const sonuc = profilGiris(profilleriYukle(), eposta, sifre);
    if (!sonuc.ok) {
      setUyari(hataMetni(sonuc.kod, sonuc.p));
      return;
    }
    profilleriKaydet(sonuc.deger.liste);
    const profil = sonuc.deger.profil;
    const secili = profil.apiler[0];
    setUyari("");
    setSifre("");
    onAnahtar(profil.apiler.length > 0);
    onTercih({
      ...tercih,
      kisi: profil.id,
      saglayici: secili?.saglayici ?? tercih.saglayici,
      giris: secili ? (secili.hat === "deneme" ? "deneme" : "anahtar") : "agentsiz",
    });
  }

  return (
    <div className="gate">
      <div className="gate-in">
        <span className="mark" aria-hidden="true">K</span>
        <h1 className="serif">Nasıl açalım?</h1>
        <p className="muted">Her kişinin kendi hesabı vardır. Giriş e-posta ve şifredir. PIN sorulmaz. Model, ayarlardan o kişinin anahtarları arasından seçilir.</p>
        <div className="gate-grid">
          <section className="card gate-card">
            <h2>Hesap</h2>
            <p>İlk giriş hesabı açar. Aynı e-posta bir sonraki açılışta aynı şifreyi ister. Anahtarlar bu kişiye yazılır.</p>
            <input className="input" type="email" autoComplete="off" aria-label="E-posta" placeholder="E-posta" value={eposta} onChange={(e) => setEposta(e.target.value)} />
            <input className="input" type="password" autoComplete="off" aria-label="Şifre" placeholder="Şifre" value={sifre} onChange={(e) => setSifre(e.target.value)} />
            <button type="button" className="btn primary" onClick={girisYap}>Giriş</button>
          </section>
          <section className="card gate-card">
            <h2>Modelsiz</h2>
            <p>Büro ekranları açılır. Soru gönderilmez. Codex sayfasında Google köprüsü yoktur; orası da böyle açılır.</p>
            <button type="button" className="btn" onClick={() => sec("agentsiz")}>Büroyu aç</button>
          </section>
          <section className="card gate-card">
            <h2>Claude sayfası</h2>
            <p>Sayfa Claude içinde açılınca model, Claude’un hesabıdır. Bu da ayarlardan seçilebilir.</p>
            <button type="button" className="btn" disabled={!claude} title={claude ? "" : "Bu sayfa Claude içinde değil."} onClick={() => sec("claude")}>
              {claude ? "Claude ile aç" : "Bu açılışta yok"}
            </button>
          </section>
        </div>
        {uyari ? <p className="warn">{uyari}</p> : null}
        <p className="small faint">Sağlayıcı herhangi bir ad olabilir. Bir kişinin birden fazla anahtarı olur. Bu açılış hücre yazmaz; hesap satırı büro dosyasına, yazma kopyada denenince gider.</p>
      </div>
    </div>
  );
}
