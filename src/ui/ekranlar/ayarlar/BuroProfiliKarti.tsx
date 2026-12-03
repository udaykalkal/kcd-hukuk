import { useMemo, useState } from "react";
import { buroEkipGorunumu, type BuroProfili } from "../../../oturum/ayarVeri";
import { AyarSatiri } from "../../ds";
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

/** "Büro profili" (Ayarlar › Ofis › Büro): one line for each büro (name, attorney line, letterhead and logo, as the documents print them) with Düzenle for an administrator. */
export function BuroProfiliSatirlari() {
  const o = useOturum();
  const g = useMemo(() => (o.magaza ? buroEkipGorunumu(o.magaza) : null), [o.magaza]);
  const [acik, setAcik] = useState<string | null>(null);
  // only an administrator edits the office profile: the control is not offered to anybody else (the relay refuses it anyway)
  const yonetici = useYonetici();
  if (!g) return null;
  const secili = g.burolar.find((b) => b.kod === acik);
  return (
    <>
      {g.burolar.map((b) => (
        <AyarSatiri
          key={b.kod}
          ikon="file"
          ton="blue"
          etiket={`Büro profili · ${b.kod}`}
          baslik={g.burolar.length > 1 ? `Büro profili · ${b.kod}${b.ana ? " (ana büro)" : ""}` : "Büro profili"}
          alt={[b.tamAd, b.vekil].filter(Boolean).join(" · ") || "Henüz yazılmadı"}
          sag={yonetici ? <button type="button" className="btn" onClick={() => setAcik(b.kod)}>Düzenle</button> : undefined}
        />
      ))}
      {secili ? <ProfilFormu profil={secili} onKapat={() => setAcik(null)} /> : null}
    </>
  );
}
