import { useMemo, useState } from "react";
import { buroEkipGorunumu, type BuroProfili } from "../../../oturum/ayarVeri";
import { AyarSatiri } from "../../ds";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { BuroEklePenceresi } from "./BuroEklePenceresi";
import { Alan, Cerceve } from "./FormPenceresi";
import { alindi } from "../../../oturum/kayitSonucu";

function ProfilFormu({ profil, onKapat }: { profil: BuroProfili; onKapat: () => void }) {
  const komut = useKomut();
  const [tamAd, setTamAd] = useState(profil.tamAd);
  return (
    <Cerceve baslik={`${profil.kod} · büro profili`} onKapat={onKapat} mesgul={komut.calisiyor} dugme="Kaydet" onGonder={async () => {
      const y = await komut.calistir("buroProfiliKaydet", { kod: profil.kod, tamAd });
      return alindi(y);
    }}>
      <Alan id="bp-ad" ad="Büro adı" deger={tamAd} onDegis={setTamAd} />
    </Cerceve>
  );
}

/** The quiet line under a büro: its printed name, then what is closed or still missing. */
const satirAlti = (b: BuroProfili): string => {
  const ad = b.tamAd || (b.ana ? "Henüz yazılmadı" : b.ad);
  if (b.ana) return ad;
  if (b.kapali) return `${ad} · Kapalı`;
  return [ad, ...b.eksikler].join(" · ");
};

/**
 * The büro lines (Ayarlar › Ofis › Büro). The main büro keeps its profile line; every other büro also says what is still
 * missing and opens in the büro window. Only an administrator is offered a control. The letterhead is the firm's own,
 * the same for every büro.
 */
export function BuroProfiliSatirlari() {
  const o = useOturum();
  const g = useMemo(() => (o.magaza ? buroEkipGorunumu(o.magaza) : null), [o.magaza]);
  const [acik, setAcik] = useState<string | null>(null);
  // only an administrator edits the office: the controls are not offered to anybody else (the relay refuses them anyway)
  const yonetici = useYonetici();
  const kapi = o.islem.buroKapisi();
  if (!g) return null;
  const secili = g.burolar.find((b) => b.kod === acik);
  return (
    <>
      {g.burolar.map((b) => (
        <AyarSatiri
          key={b.kod}
          pasif={b.kapali}
          ikon="file"
          ton="blue"
          etiket={`Büro profili · ${b.kod}`}
          baslik={g.burolar.length > 1 ? `Büro profili · ${b.kod}${b.ana ? " (ana büro)" : ""}` : "Büro profili"}
          alt={satirAlti(b)}
          sag={yonetici ? <button type="button" className="btn" onClick={() => setAcik(b.kod)}>Düzenle</button> : undefined}
        />
      ))}
      {yonetici && kapi ? <AyarSatiri ikon="plus" ton="blue" baslik="Başka bir büro" alt="Büyük bir müvekkilin işini ayırmak için, kendi takvimiyle." sag={<button type="button" className="btn" onClick={() => setAcik("")}>Büro ekle</button>} /> : null}
      {acik === "" && kapi ? <BuroEklePenceresi kapi={kapi} buro={null} burolar={g.burolar} ekip={g.ekip} onKapat={() => setAcik(null)} /> : null}
      {secili && (secili.ana || !kapi) ? <ProfilFormu profil={secili} onKapat={() => setAcik(null)} /> : null}
      {secili && !secili.ana && kapi ? <BuroEklePenceresi kapi={kapi} buro={secili} burolar={g.burolar} ekip={g.ekip} onKapat={() => setAcik(null)} /> : null}
    </>
  );
}
