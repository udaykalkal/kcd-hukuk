import { useEffect, useState } from "react";
import { dosyaBul } from "../../alan/dosya/sorgular";
import { bugun } from "../../cekirdek/tarih";
import { ofisIzgara } from "../../oturum/ortak";
import { Pencere } from "../ds";
import { KAYIT_IKONU } from "../ikonHaritasi";
import { useOturum, useSorgu } from "../kancalar";
import { YeniBelgeFormu } from "../ekranlar/belge/YeniBelge";
import { kagitDosyasi } from "../ekranlar/belge/kagitDosya";
import { GorevFormu, NotFormu, ToplantiFormu } from "../ekranlar/dosya/IsFormlari";
import { SureFormu, TebligatFormu } from "../ekranlar/dosya/SureFormlari";
import { YeniDosyaFormu, YeniMuvekkilFormu } from "../ekranlar/dosya/YeniFormlar";
import { MasrafFormuGovde, TahsilatFormuGovde } from "../ekranlar/mali/MaliFormlari";
import type { YeniBitti } from "../ekranlar/ortak/FormAlt";
import { dosyaninMuvekkili, KayitSecici, type Secim } from "../ekranlar/ortak/KayitSecici";
import { DurusmaFormu } from "../ekranlar/takvim/DurusmaFormlari";
import { Ikon, type IkonAd } from "./Ikon";
import type { YeniBaglami } from "./yeniBaglam";

/** What a kind needs to be tied to: a dosya, a müvekkil or either; `zorunlu` false means it may stand alone. */
interface Secici {
  dosya: boolean;
  muvekkil: boolean;
  zorunlu: boolean;
}

/** The kinds of the window, in the order they are offered. A kind is listed only when its form works. */
const KALEMLER: readonly { ad: string; ikon: IkonAd; secici: Secici | null }[] = [
  { ad: "Dosya", ikon: KAYIT_IKONU.klasor, secici: null },
  { ad: "Müvekkil", ikon: KAYIT_IKONU.muvekkil, secici: null },
  { ad: "Duruşma", ikon: KAYIT_IKONU.durusma, secici: { dosya: true, muvekkil: false, zorunlu: true } },
  // the görev and toplantı commands keep a dosya link only, so a müvekkil is not offered for them
  { ad: "Görev", ikon: KAYIT_IKONU.gorev, secici: { dosya: true, muvekkil: false, zorunlu: false } },
  { ad: "Toplantı", ikon: KAYIT_IKONU.toplanti, secici: { dosya: true, muvekkil: false, zorunlu: false } },
  { ad: "Süre", ikon: KAYIT_IKONU.sure, secici: { dosya: true, muvekkil: false, zorunlu: true } },
  { ad: "Not", ikon: KAYIT_IKONU.not, secici: { dosya: true, muvekkil: true, zorunlu: true } },
  { ad: "Tahsilat", ikon: KAYIT_IKONU.tahsilat, secici: { dosya: true, muvekkil: true, zorunlu: true } },
  { ad: "Masraf", ikon: KAYIT_IKONU.masraf, secici: { dosya: true, muvekkil: true, zorunlu: true } },
  { ad: "Tebligat", ikon: KAYIT_IKONU.tebligat, secici: { dosya: true, muvekkil: false, zorunlu: true } },
  { ad: "Belge", ikon: KAYIT_IKONU.belge, secici: { dosya: true, muvekkil: false, zorunlu: true } },
];

const secici = (ad: string): Secici | null => KALEMLER.find((k) => k.ad === ad)?.secici ?? null;

/** The record a screen was on, if the kind can be tied to it. */
function baglamSecimi(b: YeniBaglami | undefined, s: Secici | null): Secim | null {
  if (!s) return null;
  if (b?.dosya && s.dosya) return { tur: "dosya", no: b.dosya };
  if (b?.muvekkil && s.muvekkil) return { tur: "muvekkil", no: b.muvekkil };
  return null;
}

const uyumlu = (c: Secim | null, s: Secici | null): boolean => c !== null && s !== null && (c.tur === "dosya" ? s.dosya : s.muvekkil);

/** The number a command put in its activity line: "Görev eklendi · G-0123" gives "G-0123". */
const yeniNo = (etkinlik: string | null): string => etkinlik?.split(" · ")[1]?.trim() ?? "";

/**
 * "Yeni" on every screen: picks what to make, asks what it is about ("Neyle ilgili?"), then shows that kind's own
 * fields. Nothing is written until the form is sent.
 */
export function YeniMenu({ acik, baslangic, baglam, simdi, onKapat }: { acik: boolean; baslangic: string; baglam?: YeniBaglami; simdi?: Date; onKapat: () => void }) {
  const [kalem, setKalem] = useState(baslangic);
  const [secim, setSecim] = useState<Secim | null>(null);
  const [ardisik, setArdisik] = useState(false);
  const [son, setSon] = useState("");
  const o = useOturum();
  const okuma = useSorgu(ofisIzgara);
  const baglamDosya = baglam?.dosya;
  const baglamMuvekkil = baglam?.muvekkil;
  useEffect(() => {
    if (!acik) return;
    setKalem(baslangic);
    setSecim(baglamSecimi({ ...(baglamDosya ? { dosya: baglamDosya } : {}), ...(baglamMuvekkil ? { muvekkil: baglamMuvekkil } : {}) }, secici(baslangic) ?? { dosya: true, muvekkil: true, zorunlu: true }));
    setArdisik(false);
    setSon("");
  }, [acik, baslangic, baglamDosya, baglamMuvekkil]);
  if (!acik) return null;

  const yazabilir = o.magaza !== null && o.profil !== null;
  const s = secici(kalem);
  const gun = simdi ?? new Date();
  const dosyaNo = secim?.tur === "dosya" ? secim.no : "";
  const dosyaSatiri = dosyaBul(okuma, dosyaNo);
  const muvekkilNo = secim?.tur === "muvekkil" ? secim.no : dosyaninMuvekkili(dosyaSatiri?.satir);

  function kalemSec(ad: string) {
    setKalem(ad);
    setArdisik(false);
    setSon("");
    if (!uyumlu(secim, secici(ad))) setSecim(baglamSecimi({ ...(baglamDosya ? { dosya: baglamDosya } : {}), ...(baglamMuvekkil ? { muvekkil: baglamMuvekkil } : {}) }, secici(ad)));
  }

  /** A save went through: close, or (with "bir tane daha") stay and say what was made. */
  function bitti(b: YeniBitti) {
    if (!ardisik) {
      onKapat();
      return;
    }
    const no = yeniNo(b.etkinlik);
    setSon(`${kalem}${no ? ` ${no}` : ""} eklendi.`);
  }

  const ortak = { onBitti: bitti, onKapat, ardisik, onArdisik: setArdisik };
  const belgeAc = (id: string, no: string) => {
    location.hash = `dosyalar?k=${encodeURIComponent(no)}&b=${encodeURIComponent(id)}`;
  };

  return (
    <Pencere baslik="Yeni" onKapat={onKapat} disKapatir={false} boyut="orta">
      <div className="menu sekme" role="group" aria-label="Ne eklenecek">
        {KALEMLER.map((k) => (
          <button key={k.ad} type="button" className="mi" aria-pressed={kalem === k.ad} onClick={() => kalemSec(k.ad)}><Ikon ad={k.ikon} sm />{k.ad}</button>
        ))}
      </div>
      {!yazabilir ? <p role="status" className="small">Yazmak için tablolara bağlanın ve kim olduğunuzu seçin.</p> : null}
      {yazabilir && son ? <p role="status" className="small muted yn-son">{son}</p> : null}
      {yazabilir && s ? (
        <div className="yn-secici">
          <KayitSecici dosya={s.dosya} muvekkil={s.muvekkil} deger={secim} onSec={setSecim} bugun={bugun(gun)} />
        </div>
      ) : null}
      {yazabilir && kalem === "Dosya" ? <YeniDosyaFormu {...ortak} /> : null}
      {yazabilir && kalem === "Müvekkil" ? <YeniMuvekkilFormu {...ortak} /> : null}
      {yazabilir && kalem === "Duruşma" ? <DurusmaFormu dosya={dosyaNo} {...ortak} /> : null}
      {yazabilir && kalem === "Görev" ? <GorevFormu dosya={dosyaNo} {...ortak} /> : null}
      {yazabilir && kalem === "Toplantı" ? <ToplantiFormu dosya={dosyaNo} {...ortak} /> : null}
      {yazabilir && kalem === "Süre" ? <SureFormu dosya={dosyaNo} simdi={gun} {...ortak} /> : null}
      {yazabilir && kalem === "Not" ? <NotFormu dosya={dosyaNo} muvekkil={secim?.tur === "muvekkil" ? secim.no : ""} {...ortak} /> : null}
      {yazabilir && kalem === "Tahsilat" ? <TahsilatFormuGovde muvekkil={muvekkilNo} bugun={bugun(gun)} {...(dosyaNo ? { dosya: dosyaNo } : {})} {...ortak} /> : null}
      {yazabilir && kalem === "Masraf" ? <MasrafFormuGovde muvekkil={muvekkilNo} bugun={bugun(gun)} {...(dosyaNo ? { dosya: dosyaNo } : {})} {...ortak} /> : null}
      {yazabilir && kalem === "Tebligat" ? <TebligatFormu dosya={dosyaNo} simdi={gun} {...ortak} /> : null}
      {yazabilir && kalem === "Belge" ? (
        <YeniBelgeFormu dosya={dosyaSatiri ? kagitDosyasi(dosyaSatiri.tur, dosyaSatiri.satir) : null} zaman={bugun(gun)} kim={o.profil?.kisa ?? "oturum"} onAc={belgeAc} onBitti={() => onKapat()} onKapat={onKapat} />
      ) : null}
      {yazabilir && kalem === "" ? <p className="small">Ne eklemek istediğinizi yukarıdan seçin.</p> : null}
    </Pencere>
  );
}
