import { useMemo, useState } from "react";
import { buroEkipGorunumu, type BuroProfili } from "../../../oturum/ayarVeri";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { Alan, Cerceve } from "./FormPenceresi";
import { alindi } from "../../../oturum/kayitSonucu";

function ProfilFormu({ profil, onKapat }: { profil: BuroProfili; onKapat: () => void }) {
  const komut = useKomut();
  const [tamAd, setTamAd] = useState(profil.tamAd);
  const [vekil, setVekil] = useState(profil.vekil);
  const [antet, setAntet] = useState(profil.antet);
  const [logo, setLogo] = useState(profil.logo);
  return (
    <Cerceve baslik={`${profil.kod} · büro profili`} onKapat={onKapat} mesgul={komut.calisiyor} dugme="Kaydet" onGonder={async () => {
      const y = await komut.calistir("buroProfiliKaydet", { kod: profil.kod, tamAd, vekil, antet, logo });
      return alindi(y);
    }}>
      <Alan id="bp-ad" ad="Büro adı" deger={tamAd} onDegis={setTamAd} />
      <Alan id="bp-vekil" ad="Vekil satırı" deger={vekil} onDegis={setVekil} />
      <Alan id="bp-antet" ad="Antet" deger={antet} onDegis={setAntet} />
      <Alan id="bp-logo" ad="Logo (Drive dosya kimliği, boş olabilir)" deger={logo} onDegis={setLogo} />
    </Cerceve>
  );
}

/** "Büro profili" (Ayarlar › Ofis): each büro's name, attorney line, letterhead and logo, as the documents print them. */
export function BuroProfiliKarti() {
  const o = useOturum();
  const g = useMemo(() => (o.magaza ? buroEkipGorunumu(o.magaza) : null), [o.magaza]);
  const [acik, setAcik] = useState<string | null>(null);
  // only an administrator edits the office profile: the control is not offered to anybody else (the relay refuses it anyway)
  const yonetici = useYonetici();
  if (!g) return null;
  const secili = g.burolar.find((b) => b.kod === acik);
  return (
    <section className="set-group" aria-label="Büro profili">
      <div className="set-gh">
        <h3 className="card-t">Büro profili</h3>
      </div>
      <div className="card set-card">
        {g.burolar.map((b) => (
          <div className="set-row" key={b.kod}>
            <div className="set-l"><div className="set-lt"><div className="set-label">{b.kod}{b.ana ? " · ana büro" : ""}</div><div className="set-desc">{[b.tamAd, b.vekil].filter(Boolean).join(" · ") || "Henüz yazılmadı"}</div></div></div>
            {yonetici ? <div className="set-c"><button type="button" className="btn ghost sm" onClick={() => setAcik(b.kod)}>Düzenle</button></div> : null}
          </div>
        ))}
      </div>
      {secili ? <ProfilFormu profil={secili} onKapat={() => setAcik(null)} /> : null}
    </section>
  );
}
