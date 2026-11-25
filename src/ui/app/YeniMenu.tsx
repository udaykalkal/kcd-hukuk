import { Ikon, type IkonAd } from "./Ikon";
import { useEffect, useState } from "react";
import { dosyaBul, kapandiMi, muvekkilBul, muvekkilinDosyalari } from "../../alan/dosya/sorgular";
import { sonrakiBilgi } from "../../alan/dosya/sorguListe";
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
<<<<<<< HEAD
import { Ikon, type IkonAd } from "./Ikon";
import type { YeniBaglami } from "./yeniBaglam";
=======
import { useYeni, type YeniBaglami } from "./yeniBaglam";
>>>>>>> main

/** What a kind needs to be tied to: a dosya, a müvekkil or either; `zorunlu` false means it may stand alone. */
interface Secici {
  dosya: boolean;
  muvekkil: boolean;
  zorunlu: boolean;
}

<<<<<<< HEAD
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
=======
/** The three rows of the window: what lands on the calendar, what is money, what is a record. */
const GRUPLAR = ["Takvim", "Para", "Kayıt"] as const;
type Grup = (typeof GRUPLAR)[number];

/** The kinds of the window, in the order they are offered in their row. A kind is listed only when its form works. */
const KALEMLER: readonly { ad: string; grup: Grup; ikon: IkonAd; secici: Secici | null }[] = [
  { ad: "Duruşma", ikon: "scale", grup: "Takvim", secici: { dosya: true, muvekkil: false, zorunlu: true } },
  { ad: "Süre", ikon: "hourglass", grup: "Takvim", secici: { dosya: true, muvekkil: false, zorunlu: true } },
  // the görev and toplantı commands keep a dosya link only, so a müvekkil is not offered for them
  { ad: "Görev", ikon: "check", grup: "Takvim", secici: { dosya: true, muvekkil: false, zorunlu: false } },
  { ad: "Toplantı", ikon: "users", grup: "Takvim", secici: { dosya: true, muvekkil: false, zorunlu: false } },
  { ad: "Tahsilat", ikon: "coins", grup: "Para", secici: { dosya: true, muvekkil: true, zorunlu: true } },
  { ad: "Masraf", ikon: "receipt", grup: "Para", secici: { dosya: true, muvekkil: true, zorunlu: true } },
  { ad: "Not", ikon: "note", grup: "Kayıt", secici: { dosya: true, muvekkil: true, zorunlu: true } },
  { ad: "Tebligat", ikon: "mail", grup: "Kayıt", secici: { dosya: true, muvekkil: false, zorunlu: true } },
  { ad: "Belge", ikon: "file", grup: "Kayıt", secici: { dosya: true, muvekkil: false, zorunlu: true } },
  { ad: "Dosya", ikon: "folder", grup: "Kayıt", secici: null },
  { ad: "Müvekkil", ikon: "user", grup: "Kayıt", secici: null },
>>>>>>> main
];

const SON_KALEM = "kcd2:yeni:son:";

/** The kind this person last used on this device ("" when none, or one the window no longer offers). */
function sonKalem(kisi: string): string {
  try {
    const k = localStorage.getItem(SON_KALEM + kisi) ?? "";
    return KALEMLER.some((x) => x.ad === k) ? k : "";
  } catch {
    return "";
  }
}

function sonKalemYaz(kisi: string, kalem: string): void {
  try {
    localStorage.setItem(SON_KALEM + kisi, kalem);
  } catch {
    /* a private window keeps nothing */
  }
}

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

/** Where a made record can be seen: its own page, or the page of the dosya or müvekkil it was added to. */
function sonucAdresi(kalem: string, no: string, dosyaNo: string, muvekkilNo: string): { adres: string; metin: string } | null {
  if (kalem === "Dosya" && no) return { adres: `#dosyalar?k=${encodeURIComponent(no)}`, metin: "Dosyayı aç" };
  if (kalem === "Müvekkil" && no) return { adres: `#dosyalar?m=${encodeURIComponent(no)}`, metin: "Müvekkili aç" };
  if (dosyaNo) return { adres: `#dosyalar?k=${encodeURIComponent(dosyaNo)}`, metin: "Dosyayı aç" };
  if (muvekkilNo) return { adres: `#dosyalar?m=${encodeURIComponent(muvekkilNo)}`, metin: "Müvekkili aç" };
  return null;
}

interface Sonuc {
  metin: string;
  baglanti: { adres: string; metin: string } | null;
  kalem: string;
  baglam: YeniBaglami;
}

/** What a screen opened "Yeni" on, in a few words: the card the lawyer sees instead of a search box. */
function BaglamOzeti({ secim, bugunIso, onDegistir }: { secim: Secim; bugunIso: string; onDegistir: () => void }) {
  const okuma = useSorgu(ofisIzgara);
  let baslik = secim.no;
  let alt = "";
  if (secim.tur === "dosya") {
    const s = dosyaBul(okuma, secim.no)?.satir;
    if (s) {
      baslik = s.muvekkil ? (s.karsi ? `${s.muvekkil} – ${s.karsi}` : s.muvekkil) : (s.konu || secim.no);
      const sonraki = sonrakiBilgi(s.sonraki, bugunIso);
      alt = [[s.merci, s.esas].filter(Boolean).join(" · "), sonraki.ton === "yok" ? "" : `Sonraki: ${[sonraki.ana, sonraki.alt].filter(Boolean).join(" · ")}`].filter(Boolean).join("  |  ");
    }
  } else {
    const m = muvekkilBul(okuma, secim.no);
    if (m) {
      baslik = m.ad ?? secim.no;
      const adet = muvekkilinDosyalari(okuma, secim.no).filter((d) => !kapandiMi(d.satir.durum ?? "")).length;
      alt = adet ? `${adet} açık dosya` : "Açık dosyası yok";
    }
  }
  return (
    <section className="yn-ozet" aria-label="Neyle ilgili?">
      <div className="yn-ozet-g">
        <span className="small muted">Neyle ilgili? · <span className="num">{secim.no}</span></span>
        <strong className="yn-ozet-t">{baslik}</strong>
        {alt ? <span className="small muted yn-ozet-a">{alt}</span> : null}
      </div>
      <button type="button" className="btn ghost sm" onClick={onDegistir}>değiştir</button>
    </section>
  );
}

/**
 * "Yeni" on every screen: picks what to make (Takvim, Para, Kayıt), asks what it is about ("Neyle ilgili?"), then shows
 * that kind's own fields. Nothing is written until the form is sent. Opened from a dosya or müvekkil page the record
 * is already chosen and shown as a short card; the kind used last is remembered for this person on this device.
 */
export function YeniMenu({ acik, baslangic, baglam, simdi, onKapat }: { acik: boolean; baslangic: string; baglam?: YeniBaglami; simdi?: Date; onKapat: () => void }) {
  const [kalem, setKalem] = useState(baslangic);
  const [secim, setSecim] = useState<Secim | null>(null);
  const [baglamdan, setBaglamdan] = useState(false);
  const [ardisik, setArdisik] = useState(false);
  const [son, setSon] = useState<Sonuc | null>(null);
  const [sonuc, setSonuc] = useState<Sonuc | null>(null);
  const o = useOturum();
  const yeni = useYeni();
  const okuma = useSorgu(ofisIzgara);
  const baglamDosya = baglam?.dosya;
  const baglamMuvekkil = baglam?.muvekkil;
  const kisi = o.profil?.kisa ?? "";
  useEffect(() => {
    if (!acik) return;
    const k = baslangic || sonKalem(kisi);
    const b = { ...(baglamDosya ? { dosya: baglamDosya } : {}), ...(baglamMuvekkil ? { muvekkil: baglamMuvekkil } : {}) };
    const c = baglamSecimi(b, secici(k) ?? { dosya: true, muvekkil: true, zorunlu: true });
    setKalem(k);
    setSecim(c);
    setBaglamdan(c !== null);
    setArdisik(false);
    setSon(null);
    setSonuc(null);
  }, [acik, baslangic, baglamDosya, baglamMuvekkil, kisi]);
  // the notice that stays after the window closes goes away by itself
  useEffect(() => {
    if (acik || !sonuc) return undefined;
    const t = setTimeout(() => setSonuc(null), 20000);
    return () => clearTimeout(t);
  }, [acik, sonuc]);

  const yazabilir = o.magaza !== null && o.profil !== null;
  const s = secici(kalem);
  // the tab shown is the group of the chosen kind; before any choice the first group
  const grup: Grup = KALEMLER.find((k) => k.ad === kalem)?.grup ?? GRUPLAR[0];
  const gun = simdi ?? new Date();
  const dosyaNo = secim?.tur === "dosya" ? secim.no : "";
  const dosyaSatiri = dosyaBul(okuma, dosyaNo);
  const muvekkilNo = secim?.tur === "muvekkil" ? secim.no : dosyaninMuvekkili(dosyaSatiri?.satir);

  function kalemSec(ad: string) {
    setKalem(ad);
    setArdisik(false);
    setSon(null);
    if (kisi) sonKalemYaz(kisi, ad);
    if (!uyumlu(secim, secici(ad))) {
      const c = baglamSecimi({ ...(baglamDosya ? { dosya: baglamDosya } : {}), ...(baglamMuvekkil ? { muvekkil: baglamMuvekkil } : {}) }, secici(ad));
      setSecim(c);
      setBaglamdan(c !== null);
    }
  }

  /** A save went through: say what was made with a link; close, or (with "bir tane daha") stay for the next one. */
  function bitti(b: YeniBitti) {
    const no = yeniNo(b.etkinlik);
    const sonuc: Sonuc = {
      metin: `${kalem}${no ? ` ${no}` : ""} eklendi.`,
      baglanti: sonucAdresi(kalem, no, dosyaNo, secim?.tur === "muvekkil" ? secim.no : ""),
      kalem,
      baglam: { ...(dosyaNo ? { dosya: dosyaNo } : {}), ...(secim?.tur === "muvekkil" ? { muvekkil: secim.no } : {}) },
    };
    if (kisi) sonKalemYaz(kisi, kalem);
    if (!ardisik) {
      setSonuc(sonuc);
      onKapat();
      return;
    }
    setSon(sonuc);
  }

  if (!acik) {
    if (!sonuc) return null;
    return (
      <div className="yn-sonuc" role="status" aria-label="Eklendi">
        <span>{sonuc.metin}</span>
        {sonuc.baglanti ? <a href={sonuc.baglanti.adres} onClick={() => setSonuc(null)}>{sonuc.baglanti.metin}</a> : null}
        <button type="button" className="btn sm" onClick={() => yeni.ac(sonuc.kalem, sonuc.baglam)}>Bir tane daha</button>
        <button type="button" className="btn ghost sm" aria-label="Bildirimi kapat" onClick={() => setSonuc(null)}>✕</button>
      </div>
    );
  }

  const ortak = { onBitti: bitti, onKapat, ardisik, onArdisik: setArdisik };
  const belgeAc = (id: string, no: string) => {
    location.hash = `dosyalar?k=${encodeURIComponent(no)}&b=${encodeURIComponent(id)}`;
  };

  return (
    <Pencere baslik="Yeni" onKapat={onKapat} disKapatir={false} boyut="orta">
<<<<<<< HEAD
      <div className="menu sekme" role="group" aria-label="Ne eklenecek">
        {KALEMLER.map((k) => (
          <button key={k.ad} type="button" className="mi" aria-pressed={kalem === k.ad} onClick={() => kalemSec(k.ad)}><Ikon ad={k.ikon} sm />{k.ad}</button>
=======
      <div className="yn-sekmeler" role="tablist" aria-label="Ne eklenecek">
        {GRUPLAR.map((g) => (
          <button key={g} type="button" role="tab" aria-selected={grup === g} className={grup === g ? "on" : ""} onClick={() => grup !== g && kalemSec(KALEMLER.find((k) => k.grup === g)?.ad ?? "")}>{g}</button>
        ))}
      </div>
      <div className="yn-kutular" role="group" aria-label={grup}>
        {KALEMLER.filter((k) => k.grup === grup).map((k) => (
          <button key={k.ad} type="button" className={kalem === k.ad ? "yn-kutu on" : "yn-kutu"} aria-pressed={kalem === k.ad} onClick={() => kalemSec(k.ad)}><Ikon ad={k.ikon} /><span>{k.ad}</span></button>
>>>>>>> main
        ))}
      </div>
      {!yazabilir ? <p role="status" className="small">Yazmak için tablolara bağlanın ve kim olduğunuzu seçin.</p> : null}
      {yazabilir && son ? (
        <p role="status" className="small muted yn-son">{son.metin}{son.baglanti ? <> <a href={son.baglanti.adres}>{son.baglanti.metin}</a></> : null}</p>
      ) : null}
      {yazabilir && s ? (
        <div className="yn-secici">
          {baglamdan && secim ? (
            <BaglamOzeti secim={secim} bugunIso={bugun(gun)} onDegistir={() => { setBaglamdan(false); setSecim(null); }} />
          ) : (
            <KayitSecici dosya={s.dosya} muvekkil={s.muvekkil} deger={secim} onSec={(c) => { setBaglamdan(false); setSecim(c); }} bugun={bugun(gun)} />
          )}
        </div>
      ) : null}
      {yazabilir && kalem === "Dosya" ? <YeniDosyaFormu {...ortak} /> : null}
      {yazabilir && kalem === "Müvekkil" ? <YeniMuvekkilFormu {...ortak} /> : null}
      {yazabilir && kalem === "Duruşma" ? <DurusmaFormu dosya={dosyaNo} simdi={gun} {...ortak} /> : null}
      {yazabilir && kalem === "Görev" ? <GorevFormu dosya={dosyaNo} simdi={gun} {...ortak} /> : null}
      {yazabilir && kalem === "Toplantı" ? <ToplantiFormu dosya={dosyaNo} simdi={gun} {...ortak} /> : null}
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
