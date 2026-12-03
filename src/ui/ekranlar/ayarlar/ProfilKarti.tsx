import { useState } from "react";
import { fotoAdresi } from "../../../alan/kisi/sorgu";
import { KisiAvatar } from "../../app/KisiAvatar";
import { cikisIstegiGonder, KALICI_DEGIL } from "../../../oturum/cikisIstegi";
import { anahtarDeposu } from "../../../cekirdek/sifreli";
import { cihazTemizle, cikisTemizligi, ortakMi } from "../../../oturum/ortakBilgisayar";
import { buroEkipGorunumu } from "../../../oturum/ayarVeri";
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
      // the relay says whether the sign-out reached the database; if not, the lawyer reads it here before the page leaves (R-46)
      const gonder = async () => {
        const { kalici } = await cikisIstegiGonder(adres);
        if (kalici) return void location.assign("/");
        cikisNotuKoy(KALICI_DEGIL);
        setTimeout(() => location.assign("/"), 6000);
      };
      if (not) setTimeout(() => void gonder(), 2500);
      else void gonder();
    }
  }

  const komut = useKomut();
  const [fotoAcik, fotoAcikKoy] = useState(false);
  const kisa = oturum.profil?.kisa ?? "";
  const kisaAd = (oturum.magaza ? buroEkipGorunumu(oturum.magaza).ekip.find((e) => e.kisa === kisa)?.ad : "") || kisa;
  // the raw cell is an inline picture or a reference; only what can be shown counts as "their own photo"
  const ownFoto = fotoAdresi(oturum.magaza?.baglanti?.ekip.find((e) => e.kisa === kisa)?.foto ?? "");
  return (
    <>
      <section className="card ayar-kart ayar-profil" aria-label="Profil">
        {kisa ? <KisiAvatar kisi={kisa} boyut="lg" /> : null}
        <div className="ayar-profil-metin">
          <span className="ayar-profil-ad">{oturum.profil ? kisaAd : "Bu bilgisayar"}</span>
          <span className="small muted">{cikisNotu ? cikisNotu : oturum.profil ? hesap : `Kimin çalıştığı seçilmedi (Veri ve bakım bölümünden bağlanın). ${hesap}`}</span>
          {kisa ? <span className="small muted">{ownFoto ? "Kendi fotoğrafınız kullanılıyor; ofisteki herkes görür." : "Varsayılan görünüm kullanılıyor."}</span> : null}
        </div>
        <div className="btn-row">
          {kisa ? <button type="button" className="btn" onClick={() => fotoAcikKoy(true)}>Fotoğrafı değiştir</button> : null}
          {kisa && ownFoto ? <button type="button" className="btn ghost" disabled={komut.calisiyor} onClick={() => void komut.calistir("ekipFoto", { kisaAd: kisa, foto: "" })}>Varsayılana dön</button> : null}
          {oturum.profil ? <button type="button" className="btn" onClick={() => void oturum.islem.profiliDegistir()}>Profili değiştir</button> : null}
          <button type="button" className="btn" onClick={() => void cikis()}>Çıkış</button>
        </div>
      </section>
      {fotoAcik ? <FotoPenceresi kisa={kisa} onKapat={() => fotoAcikKoy(false)} /> : null}
    </>
  );
}
