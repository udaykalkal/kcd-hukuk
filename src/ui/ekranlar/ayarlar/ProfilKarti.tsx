import { useState } from "react";
import { fotoAdresi } from "../../../alan/kisi/sorgu";
import { KisiAvatar } from "../../app/KisiAvatar";
import { cikisYapVeGit } from "../../../oturum/cikisIstegi";
import { anahtarDeposu } from "../../../cekirdek/sifreli";
import { cihazTemizle, cikisTemizligi, ortakMi } from "../../../oturum/ortakBilgisayar";
import { Kart } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { taslakNotu, taslakYazmaBekle, taslaklariTemizle } from "../belge/taslakDurum";
import { FotoPenceresi } from "./FotoPenceresi";
import type { Tercih } from "./tercih";

/** "Profil" (Ayarlar › Ben): who is at the keyboard, the photo, and Çıkış. */
export function ProfilKarti({ tercih, onTercih }: { tercih: Tercih; onTercih: (t: Tercih) => void }) {
  const oturum = useOturum();
  const hesap = oturum.kimlikli ? `${oturum.profil?.eposta ?? "Google hesabı"} · Google ile giriş` : "Deneme kopyası: Google girişi yok.";
  const [cikisNotu, cikisNotuKoy] = useState("");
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
    onTercih({ ...tercih, kisi: "" });
    const adres = oturum.cikisAdresi;
    const not = taslakNotu();
    if (not) cikisNotuKoy(not);
    if (adres) {
      if (not) setTimeout(() => void cikisYapVeGit(adres, (x) => location.assign(x)), 2500);
      else void cikisYapVeGit(adres, (x) => location.assign(x));
    }
  }

  const komut = useKomut();
  const [fotoAcik, fotoAcikKoy] = useState(false);
  const kisa = oturum.profil?.kisa ?? "";
  // the raw cell is an inline picture or a reference; only what can be shown counts as "their own photo"
  const ownFoto = fotoAdresi(oturum.magaza?.baglanti?.ekip.find((e) => e.kisa === kisa)?.foto ?? "");
  return (
    <>
      <Kart
        baslik="Profil"
        aciklama="Bu bilgisayarda kimin çalıştığı ve hangi hesapla girildiği. Taslaklarınız bu cihazda sizin için saklanır."
        durum={cikisNotu ? cikisNotu : oturum.profil ? <>Çalışan: <b>{oturum.profil.kisa}</b> · {hesap}</> : `Kimin çalıştığı seçilmedi (Veri ve bakım bölümünden bağlanın). ${hesap}`}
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
    </>
  );
}
