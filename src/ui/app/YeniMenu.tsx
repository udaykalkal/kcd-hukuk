import { KAYIT_IKONU } from "../ikonHaritasi";
import { Ikon, type IkonAd } from "./Ikon";
import { useEffect, useState } from "react";
import { dosyaBul } from "../../alan/dosya/sorgular";
import { gorunenEsas, gorunenTaraf } from "../../alan/yazim/sorgular";
import { bugun } from "../../cekirdek/tarih";
import { ofisFotografi } from "../../oturum/ortak";
import { izgaraGorunumu } from "../kancalar/izgaraGorunumu";
import { Pencere, type TintAilesi } from "../ds";
import { useOturum, useSorgu } from "../kancalar";
import { belgeIste } from "../ekranlar/asistan/belgeIstegi";
import { GorevFormu, NotFormu, ToplantiFormu } from "../ekranlar/dosya/IsFormlari";
import { SureFormu, TebligatFormu } from "../ekranlar/dosya/SureFormlari";
import { YeniDosyaFormu, YeniMuvekkilFormu } from "../ekranlar/dosya/YeniFormlar";
import { VekaletFormu } from "../ekranlar/dosya/VekaletKarti";
import { AnlasmaFormuGovde, MasrafFormuGovde, TahsilatFormuGovde } from "../ekranlar/mali/MaliFormlari";
import type { YeniBitti } from "../ekranlar/ortak/FormAlt";
import { dosyaninMuvekkili, KayitSecici, type Secim } from "../ekranlar/ortak/KayitSecici";
import { DurusmaFormu } from "../ekranlar/takvim/DurusmaFormlari";
import { useYeni, type YeniBaglami } from "./yeniBaglam";
import { YAZMA_YOK_NEDENI } from "../kayitDurumu";

/** What a kind needs to be tied to: a dosya, a müvekkil or either; `zorunlu` false means it may stand alone. */
interface Secici {
  dosya: boolean;
  muvekkil: boolean;
  zorunlu: boolean;
}

/** The three headings of the grid: what lands on the calendar, what is money, what is a record. */
const GRUPLAR = ["Takvim", "Para", "Kayıt"] as const;
type Grup = (typeof GRUPLAR)[number];

/** The kinds of the window, in the order they are offered in their row. A kind is listed only when its form works. */
export const KALEMLER: readonly { ad: string; grup: Grup; ikon: IkonAd; secici: Secici | null }[] = [
  { ad: "Duruşma", ikon: KAYIT_IKONU.durusma, grup: "Takvim", secici: { dosya: true, muvekkil: false, zorunlu: true } },
  { ad: "Süre", ikon: KAYIT_IKONU.sure, grup: "Takvim", secici: { dosya: true, muvekkil: false, zorunlu: true } },
  // the görev and toplantı commands keep a dosya link only, so a müvekkil is not offered for them
  { ad: "Görev", ikon: KAYIT_IKONU.gorev, grup: "Takvim", secici: { dosya: true, muvekkil: false, zorunlu: false } },
  { ad: "Toplantı", ikon: KAYIT_IKONU.toplanti, grup: "Takvim", secici: { dosya: true, muvekkil: false, zorunlu: false } },
  { ad: "Tahsilat", ikon: KAYIT_IKONU.tahsilat, grup: "Para", secici: { dosya: true, muvekkil: true, zorunlu: true } },
  { ad: "Masraf", ikon: KAYIT_IKONU.masraf, grup: "Para", secici: { dosya: true, muvekkil: true, zorunlu: true } },
  { ad: "Anlaşma", ikon: "anlasma", grup: "Para", secici: { dosya: true, muvekkil: true, zorunlu: true } },
  { ad: "Not", ikon: KAYIT_IKONU.not, grup: "Kayıt", secici: { dosya: true, muvekkil: true, zorunlu: true } },
  { ad: "Tebligat", ikon: KAYIT_IKONU.tebligat, grup: "Kayıt", secici: { dosya: true, muvekkil: false, zorunlu: true } },
  { ad: "Belge", ikon: KAYIT_IKONU.belge, grup: "Kayıt", secici: { dosya: true, muvekkil: false, zorunlu: false } },
  { ad: "Dosya", ikon: KAYIT_IKONU.klasor, grup: "Kayıt", secici: null },
  { ad: "Müvekkil", ikon: KAYIT_IKONU.muvekkil, grup: "Kayıt", secici: null },
  { ad: "Vekâletname", ikon: "anlasma", grup: "Kayıt", secici: { dosya: false, muvekkil: true, zorunlu: true } },
];

/** The tint of each kind's tile in the Yeni menu (the pictures `menuler.png`): calendar blue/orange/green/teal, money green/orange/purple, records pink/blue/purple/blue/teal. */
export const KALEM_TONU: Record<string, TintAilesi> = {
  Duruşma: "blue", Süre: "orange", Görev: "green", Toplantı: "teal",
  Tahsilat: "green", Masraf: "orange", Anlaşma: "purple",
  Not: "pink", Tebligat: "blue", Belge: "purple", Dosya: "blue", Müvekkil: "teal", Vekâletname: "purple",
};

export { GRUPLAR as YENI_GRUPLARI };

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
  if (kalem === "Vekâletname" && muvekkilNo) return { adres: `#dosyalar?m=${encodeURIComponent(muvekkilNo)}&s=vekaletname`, metin: "Vekâletnameyi aç" };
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

/** The dosya a form is about, in one line: "Dosya: Kurgu Ltd. · 2026/12 E. · Değiştir" (the five-row card is gone, 19-DS-08). */
function KayitSatiri({ secim, dosya, onDegistir }: { secim: Secim; dosya: Record<string, string> | undefined; onDegistir: () => void }) {
  const ad = [gorunenTaraf(dosya?.muvekkil ?? ""), gorunenEsas(dosya?.esas ?? "")].filter(Boolean).join(" · ");
  return (
    <section className="yn-kayit" aria-label="Neyle ilgili?">
      <span className="yn-kayit-ad">Dosya: {ad || secim.no} <span className="small muted num">{secim.no}</span></span>
      <button type="button" className="btn ghost sm" onClick={onDegistir}>Değiştir</button>
    </section>
  );
}

/**
 * "Yeni" on every screen, in one step: the eleven kinds in one grid under three small headings (Takvim, Para, Kayıt), the
 * kind used last marked; one press shows that kind's own fields with the record it is about in one line ("Neyle
 * ilgili?"). Nothing is written until the form is sent. Opened from a dosya or müvekkil page, or with a kind given, it goes
 * straight to the form: no grid, and the record is already chosen.
 */
export function YeniMenu({ acik, baslangic, baglam, simdi, onKapat }: { acik: boolean; baslangic: string; baglam?: YeniBaglami; simdi?: Date; onKapat: () => void }) {
  const [kalem, setKalem] = useState(baslangic);
  const [secim, setSecim] = useState<Secim | null>(null);
  const [sonKalemAd, setSonKalemAd] = useState("");
  const [sonuc, setSonuc] = useState<Sonuc | null>(null);
  const o = useOturum();
  const yeni = useYeni();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const baglamDosya = baglam?.dosya;
  const baglamMuvekkil = baglam?.muvekkil;
  const kisi = o.profil?.kisa ?? "";
  useEffect(() => {
    if (!acik) return;
    const k = baslangic; // the kind used last is only marked in the grid, never chosen for the lawyer
    const b = { ...(baglamDosya ? { dosya: baglamDosya } : {}), ...(baglamMuvekkil ? { muvekkil: baglamMuvekkil } : {}) };
    const c = baglamSecimi(b, secici(k) ?? { dosya: true, muvekkil: true, zorunlu: true });
    setKalem(k);
    setSonKalemAd(sonKalem(kisi));
    setSecim(c);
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
  // opened from a dosya or a müvekkil page the kind and the record are given: straight to the form, no grid
  const baglamli = Boolean(baglamDosya || baglamMuvekkil);
  const gun = simdi ?? new Date();
  const dosyaNo = secim?.tur === "dosya" ? secim.no : "";
  const dosyaSatiri = dosyaBul(okuma, dosyaNo);
  const muvekkilNo = secim?.tur === "muvekkil" ? secim.no : dosyaninMuvekkili(dosyaSatiri?.satir);

  // a new dosya starts on the müvekkil of the open record (the open müvekkil, or the one of the open dosya), else on none
  const yeniDosyaMuvekkili = baglamMuvekkil ?? (baglamDosya ? dosyaninMuvekkili(dosyaBul(okuma, baglamDosya)?.satir) : "");

  /** "Belge" has no form: the Asistan of the file (or the Asistan page) asks "Şablonsuz" or "Şablonla". */
  function belgeyeGec(no: string) {
    belgeIste({ dosyaNo: no, ...(baglam?.sablon ? { sablonId: baglam.sablon } : {}) });
    const hedef = no ? `dosyalar?k=${encodeURIComponent(no)}` : "asistan";
    if (window.location.hash.replace(/^#/, "") !== hedef) window.location.hash = hedef;
    onKapat();
  }

  function kalemSec(ad: string) {
    if (kisi && ad) sonKalemYaz(kisi, ad);
    if (ad === "Belge" && yazabilir) { belgeyeGec(dosyaNo || (baglamDosya ?? "")); return; }
    setKalem(ad);
    if (!uyumlu(secim, secici(ad))) {
      const c = baglamSecimi({ ...(baglamDosya ? { dosya: baglamDosya } : {}), ...(baglamMuvekkil ? { muvekkil: baglamMuvekkil } : {}) }, secici(ad));
      setSecim(c);
      }
  }

  /** A save went through: say what was made with a link; then close (the notice offers "Bir tane daha"). */
  function bitti(b: YeniBitti) {
    const no = yeniNo(b.etkinlik);
    const sonuc: Sonuc = {
      metin: b.bekliyor ? `${kalem} henüz kaydedilmedi: Yazılmayı bekleyenler listesinde.` : `${kalem}${no ? ` ${no}` : ""} eklendi.`,
      baglanti: sonucAdresi(kalem, no, dosyaNo, secim?.tur === "muvekkil" ? secim.no : ""),
      kalem,
      baglam: { ...(dosyaNo ? { dosya: dosyaNo } : {}), ...(secim?.tur === "muvekkil" ? { muvekkil: secim.no } : {}) },
    };
    if (kisi) sonKalemYaz(kisi, kalem);
    setSonuc(sonuc);
    onKapat();
  }

  // "Belge" asked for from outside (Ekle, "Bununla yaz") goes straight over; read from what was asked, never from the last opening
  const belgeIstendi = acik && baslangic === "Belge" && yazabilir;
  useEffect(() => {
    if (belgeIstendi) belgeyeGec(baglamDosya ?? "");
    // one hand-over per opening; the rest is read at that moment
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [belgeIstendi, baglamDosya, baglam?.sablon]);
  if (belgeIstendi) return null;

  if (!acik) {
    if (!sonuc) return null;
    return (
      <div className="yn-sonuc" role="status" aria-label="Eklendi">
        <span>{sonuc.metin}</span>
        {sonuc.baglanti ? <a href={sonuc.baglanti.adres} onClick={() => setSonuc(null)}>{sonuc.baglanti.metin}</a> : null}
        <button type="button" className="btn sm" onClick={() => yeni.ac(sonuc.kalem, sonuc.baglam)}>Bir tane daha</button>
        <button type="button" className="btn ghost icon sm" aria-label="Bildirimi kapat" onClick={() => setSonuc(null)}><Ikon ad="kapat" sm /></button>
      </div>
    );
  }

  const ortak = { onBitti: bitti, onKapat };
  const soz = baglam?.ilk;

  return (
    <Pencere baslik={baslangic === "Belge" ? "Yeni belge" : "Yeni"} onKapat={onKapat} disKapatir={false} boyut="M" sinif="yn-pencere">
      {kalem === "" ? (
        <div className="yn-izgara" role="group" aria-label="Ne eklenecek">
          {GRUPLAR.map((g) => (
            <section key={g} className="yn-grup" aria-label={g}>
              <h3 className="yn-baslik">{g}</h3>
              <div className="yn-kutular">
                {KALEMLER.filter((k) => k.grup === g).map((k) => (
                  <button key={k.ad} type="button" className="yn-kutu" {...(k.ad === sonKalemAd ? { "data-son": "true", "aria-description": "Son kullandığınız" } : {})} onClick={() => kalemSec(k.ad)}><Ikon ad={k.ikon} /><span>{k.ad}</span></button>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="yn-tur-satiri">
          <span className="yn-tur"><Ikon ad={KALEMLER.find((k) => k.ad === kalem)?.ikon ?? "plus"} />{kalem}</span>
          {!baglamli && baslangic !== "Belge" ? <button type="button" className="btn ghost sm" onClick={() => kalemSec("")}>Türü değiştir</button> : null}
        </div>
      )}
      {!yazabilir ? <p role="status" className="small">{YAZMA_YOK_NEDENI}</p> : null}
      {yazabilir && s && kalem !== "" ? (
        <div className="yn-secici">
          {secim?.tur === "dosya" ? (
            <KayitSatiri secim={secim} dosya={dosyaSatiri?.satir} onDegistir={() => setSecim(null)} />
          ) : (
            // a müvekkil keeps its card: what is waiting to be paid is part of what a payment form needs
            <KayitSecici dosya={s.dosya} muvekkil={s.muvekkil} deger={secim} onSec={setSecim} bugun={bugun(gun)} />
          )}
        </div>
      ) : null}
      {yazabilir && kalem === "Dosya" ? <YeniDosyaFormu {...ortak} on={{ ...(yeniDosyaMuvekkili ? { muvekkil: yeniDosyaMuvekkili } : {}), ...baglam?.on }} /> : null}
      {yazabilir && kalem === "Müvekkil" ? <YeniMuvekkilFormu {...ortak} {...(baglam?.on?.ad ? { adOn: baglam.on.ad } : {})} /> : null}
      {yazabilir && kalem === "Duruşma" ? <DurusmaFormu dosya={dosyaNo} simdi={gun} {...(soz ? { ilk: { tarih: soz.tarih ?? "", saat: soz.saat ?? "", sekil: "", yer: "", not: soz.metin ?? "" } } : {})} {...ortak} /> : null}
      {yazabilir && kalem === "Görev" ? <GorevFormu dosya={dosyaNo} simdi={gun} {...(soz ? { ilk: { is: soz.metin ?? "", son: soz.tarih ?? "", ...(soz.saat ? { saat: soz.saat } : {}) } } : {})} {...ortak} /> : null}
      {yazabilir && kalem === "Toplantı" ? <ToplantiFormu dosya={dosyaNo} simdi={gun} {...(soz ? { ilk: { baslik: soz.metin ?? "", tarih: soz.tarih ?? "", saat: soz.saat ?? "", not: "" } } : {})} {...ortak} /> : null}
      {yazabilir && kalem === "Süre" ? <SureFormu dosya={dosyaNo} simdi={gun} {...(baglam?.sure ? { sure: baglam.sure } : {})} {...ortak} /> : null}
      {yazabilir && kalem === "Not" ? <NotFormu dosya={dosyaNo} muvekkil={secim?.tur === "muvekkil" ? secim.no : ""} {...(soz?.metin ? { ilk: { metin: soz.metin } } : {})} {...ortak} /> : null}
      {yazabilir && kalem === "Tahsilat" ? <TahsilatFormuGovde muvekkil={muvekkilNo} bugun={bugun(gun)} {...(dosyaNo ? { dosya: dosyaNo } : {})} {...(soz?.tutar || soz?.tarih ? { on: { ...(soz.tutar ? { tutar: soz.tutar } : {}), ...(soz.tarih ? { tarih: soz.tarih } : {}) } } : {})} {...ortak} /> : null}
      {yazabilir && kalem === "Masraf" ? <MasrafFormuGovde muvekkil={muvekkilNo} bugun={bugun(gun)} {...(dosyaNo ? { dosya: dosyaNo } : {})} {...(soz ? { ilk: soz } : {})} {...ortak} /> : null}
      {yazabilir && kalem === "Anlaşma" ? <AnlasmaFormuGovde muvekkil={muvekkilNo} bugun={bugun(gun)} {...ortak} /> : null}
      {yazabilir && kalem === "Vekâletname" && muvekkilNo ? <VekaletFormu key={muvekkilNo} no={muvekkilNo} {...ortak} /> : null}
      {yazabilir && kalem === "Tebligat" ? <TebligatFormu dosya={dosyaNo} simdi={gun} {...ortak} /> : null}
      {dosyaSatiri?.satir.durum === "Kapandı" && ["Görev", "Toplantı", "Süre", "Not", "Duruşma", "Tebligat"].includes(kalem) ? <p className="small bad" role="note">Bu dosya kapalı. Yine de eklemek istediğinizden emin olun.</p> : null}
    </Pencere>
  );
}
