import { useMemo, useState, useSyncExternalStore } from "react";
import { rehberKur } from "../../../alan/kisi/sorgu";
import { selam } from "../../../cekirdek/selam";
import { ayAdi, bugunuBol, gelenKutusu, gunAdi, gunNo, haftaGunu, ikiHafta, type Satir } from "../../../alan/bugun/sorgular";
import { kayitAnahtari } from "../../../cekirdek/kayit";
import { bugun as bugunIso, gunMetni } from "../../../cekirdek/tarih";
import { bugunVeriKur } from "../../../oturum/bugunVeri";
import { ofisFotografi } from "../../../oturum/ortak";
import { buroluVeri } from "../../../alan/buro/sorgular";
import { temizBaslangic } from "../../../oturum/temizBaslangic";
import { resmiTabloGorunumu } from "../../../servis/resmiGirdi";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { KisiAvatar } from "../../app/KisiAvatar";
import { BUGUN_FILTRE_OLAYI, dikkatToplami } from "../../app/dikkatSayisi";
import { oranOnerisiDinle, oranOnerisiOku, oranTamiDinle, oranTamiOku } from "../../app/oranKontrol";
import { Dugme, MetaSatiri, Rozet, SayfaBasligi, Segment } from "../../ds";
import type { TintAilesi } from "../../ds/tint";
import { buroSec, useBuro, useOturum, useSorgu, useYonetici } from "../../kancalar";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { grupAdresi } from "../ayarlar/gruplar";
import { useGundem14 } from "../hukuk/gundem14";
import { bekleyenSayilari, kararListesi } from "../hukuk/kararListesi";
import { tabloAdi, useOranOzeti } from "../hukuk/oranOzeti";
import { KayitEylemleri, type EylemSonucu, type EylemTuru } from "../ortak/KayitEylemleri";
import { tamTarih } from "../ortak/tamTarih";
import { useAnahtarMetni } from "./AnahtarUyarisi";
import { DikkatBekleyenler, type DikkatOgesi } from "./DikkatBekleyenler";
import { kapatilanEkle, kapatilanOku, satirKimligi } from "./kapatilan";
import { BosGunSatiri } from "./BosGunSatiri";
import { bosGunGrupla, gunBasHarfi } from "./bosGunler";
import { HukukiGundem } from "./HukukiGundem";
import { MakineKarti } from "./MakineKarti";
import { useVekaletUyarilari } from "./VekaletUyarisi";
import { SatirBuroIsareti } from "../ortak/Buro";

const GUNDEM_SINIR = 12;

/**
 * The proposals' decision sheet is the shell's (`kcd:oranKarariAc`): asked by the window event so this screen needs no import
 * from it. When nothing opens (a shell without the sheet) the line goes to the tables page instead, so the press is never dead.
 */
function oranKarariniAc(): void {
  window.dispatchEvent(new Event("kcd:oranKarariAc"));
  window.setTimeout(() => {
    if (document.querySelector('[role="dialog"]') === null) location.hash = "#hukuk?s=resmi";
  }, 200);
}
/** How many items of one kind the attention list shows before "N daha". */
const ILK = 3;
const GORUNUM_ANAHTARI = "kcd2:bugunGorunum";
const DIKKAT_ANAHTARI = "kcd2:bugun:dikkat-kapali";

/** Whether "Dikkat bekleyenler" is folded to its strip: kept on this device. */
function useDikkatKapali(): [boolean, (k: boolean) => void] {
  const [k, set] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DIKKAT_ANAHTARI) === "1";
    } catch {
      return false;
    }
  });
  return [
    k,
    (yeni) => {
      set(yeni);
      try {
        localStorage.setItem(DIKKAT_ANAHTARI, yeni ? "1" : "0");
      } catch {
        /* the choice then lasts until the page is closed */
      }
    },
  ];
}

type Gorunum = "gun" | "hafta";
const GORUNUMLER: { id: Gorunum; ad: string }[] = [{ id: "gun", ad: "Gün" }, { id: "hafta", ad: "Hafta" }];

const trGun = (iso: string): string => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");
const gunEkle = (iso: string, n: number): string => new Date(new Date(`${iso}T12:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);

function tercihOku(): "benim" | "herkes" {
  try {
    return localStorage.getItem("kcd2:bugunFiltre") === "benim" ? "benim" : "herkes";
  } catch {
    return "herkes";
  }
}

function gorunumOku(): Gorunum {
  try {
    // a device that remembers the old "14 gün" gets Gün, which lists the coming days under the day
    return localStorage.getItem(GORUNUM_ANAHTARI) === "hafta" ? "hafta" : "gun";
  } catch {
    return "gun";
  }
}

/** The kind a row of the agenda is to the actions: an arabuluculuk row is a meeting when it is a görev row (G-), else a hearing. */
function eylemTuru(x: Satir): EylemTuru {
  if (x.tur === "arabuluculuk") return x.kayitNo.toUpperCase().startsWith("G-") ? "toplanti" : "durusma";
  return x.tur;
}

/** The tile of a row's kind (2.22.2): a hearing blue, a task green, a deadline orange, a mediation or meeting purple. The time takes the same colour. */
const TUR_KUTU: Record<Satir["tur"], { ikon: IkonAd; ton: TintAilesi }> = {
  durusma: { ikon: "durusma", ton: "blue" },
  gorev: { ikon: "gorev", ton: "green" },
  sure: { ikon: "hourglass", ton: "orange" },
  arabuluculuk: { ikon: "users", ton: "purple" },
  toplanti: { ikon: "users", ton: "purple" },
};
const TUR_ETIKET: Record<Satir["tur"], string> = { durusma: "Duruşma", sure: "Süre", toplanti: "Toplantı", gorev: "Görev", arabuluculuk: "Arabuluculuk" };

/** The Istanbul clock as "HH:MM" (the same rule as the queries). */
const yerelSaat = (simdi: Date): string => new Date(simdi.getTime() + 3 * 3_600_000).toISOString().slice(11, 16);

/**
 * The morning page (design C, release 2.21; the greeting is the title again from 2.22): the day's flow is the screen. The head holds
 * the date above the greeting ("İyi akşamlar, Asena"), the switch
 * Gün / Hafta, the day strip (Gün) and Benim / Herkes; the flow shows time, title, a plain kind line and a tick,
 * with the next hearing tinted at its hour; under a day, "Önümüzdeki günler" lists the days after it that have work (it
 * replaced the "14 gün" switch in 2.23.1); on the right "Dikkat bekleyenler" is ONE list; "Hukuki gündem" is one closed line
 * at the foot. It owns no command; a görev is ticked with the görev slice's command.
 */
export function Bugun({ simdi }: { simdi: Date }) {
  const o = useOturum();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const yonetici = useYonetici();
  const baslangic = useSorgu(temizBaslangic);
  const [filtre, setFiltre] = useState<"benim" | "herkes">(tercihOku);
  const [gorunum, setGorunumDurumu] = useState<Gorunum>(gorunumOku);
  const [secilen, setSecilen] = useState<string | null>(null);
  const [kayma, setKayma] = useState(0);
  // a line closed with Tamam is kept on this computer (`kapatilan`); the count makes the page read it again
  const [, setKapatma] = useState(0);
  const [dikkatKapali, setDikkatKapali] = useDikkatKapali();
  const [gecikenAcik, setGecikenAcik] = useState(false);
  const [sonucAcik, setSonucAcik] = useState(false);
  const [gozdenAcik, setGozdenAcik] = useState(false);
  const gazete = useGundem14(simdi);
  // what was finished on this page stays on it, struck through, until the page is left; then it leaves the open lists
  const [yapilan, setYapilan] = useState<Readonly<Record<string, { satir: Satir; bolum: string; gun: string; sira: number }>>>({});
  const tumVeri = useMemo(() => {
    if (!o.magaza || !o.profil) return null;
    const v = bugunVeriKur(o.magaza, { kim: o.profil.kisa, bekleyen: o.bekleyen, pasifler: o.pasifler });
    // a record moved to the archive stays in its tab: it no longer counts as a live row of the agenda
    const emekli = new Set(okuma?.emekli ?? []);
    const canli = (no: string): boolean => !emekli.has(kayitAnahtari(no));
    return { ...v, gorevler: v.gorevler.filter((g) => canli(g.kayitNo)), sureler: v.sureler.filter((x) => canli(x.kayitNo)), durusmalar: v.durusmalar.filter((d) => canli(d.kayitNo)) };
  }, [o.magaza, o.profil, o.bekleyen, o.pasifler, okuma]);
  const buro = useBuro();
  const ayrim = useMemo(() => (tumVeri ? buroluVeri(tumVeri, buro.disi) : null), [tumVeri, buro.disi]);
  const veri = ayrim?.icinde ?? null;
  const rehber = useMemo(() => rehberKur(o.magaza?.baglanti?.ekip ?? []), [o.magaza]);
  const gunIso = bugunIso(simdi);
  // the notices that used to stack above the day: each one is a line of the attention list now
  const vekaletler = useVekaletUyarilari(gunIso);
  const anahtarMetni = useAnahtarMetni(yonetici && o.magaza !== null);
  const oranSade = useSyncExternalStore(oranOnerisiDinle, oranOnerisiOku, oranOnerisiOku);
  const oranTam = useSyncExternalStore(oranTamiDinle, oranTamiOku, oranTamiOku);
  const oranGorunum = useMemo(() => (o.magaza ? resmiTabloGorunumu(o.magaza) : null), [o.magaza]);
  const oranSayisi = useMemo(() => (oranTam && oranGorunum ? bekleyenSayilari(kararListesi(oranTam, oranGorunum)).oneri : oranSade), [oranTam, oranGorunum, oranSade]);
  const oranOzeti = useOranOzeti();

  const secimDegis = (f: "benim" | "herkes") => {
    setFiltre(f);
    try {
      localStorage.setItem("kcd2:bugunFiltre", f);
    } catch {
      /* the choice then lasts until the page is closed */
    }
    window.dispatchEvent(new Event(BUGUN_FILTRE_OLAYI));
  };
  const gorunumDegis = (g: string) => {
    const yeni: Gorunum = g === "hafta" ? "hafta" : "gun";
    setGorunumDurumu(yeni);
    setKayma(0);
    setSecilen(null);
    try {
      localStorage.setItem(GORUNUM_ANAHTARI, yeni);
    } catch {
      /* the choice then lasts until the page is closed */
    }
  };

  // the greeting of the time of day is the title (the first name once it is known), the date is the line above it
  const baslik = <SayfaBasligi baslik={veri ? `${selam(simdi)}, ${veri.ad}` : selam(simdi)} ustSatir={tamTarih(gunIso)} sinif="bg-baslik" />;
  if (!veri) {
    return (
      <div className="page bugun">
        {baslik}
        <p className="bg-bos-tum">Büro kayıtlarına bağlanın ve kim olduğunuzu seçin.</p>
      </div>
    );
  }

  const p = { simdi, filtre, rehber, baslangic };
  const kim = o.profil?.kisa ?? "";
  const h = ikiHafta(veri, p);
  const eskiler = gelenKutusu(veri, p).filter((x) => x.tur === "sonuc");
  // with one büro chosen, work due elsewhere is never silent
  const oteki = buro.secili && ayrim ? ikiHafta(ayrim.disinda, { ...p, filtre: "herkes" }).sayilar : null;
  const otekiSayisi = oteki ? oteki.bugun + oteki.geciken : 0;
  const gundeSecili = secilen ?? gunIso;
  const veriGunleri = h.gunler.map((g) => g.gun);
  const ilkGun = veriGunleri[0] ?? gunIso;
  const sonGun = veriGunleri[veriGunleri.length - 1] ?? gunIso;
  // the days on screen: one (Gün) or seven (Hafta); the data holds today and the next 14 days
  const gunler = gorunum === "gun" ? h.gunler.filter((g) => g.gun === gundeSecili) : h.gunler.slice(kayma, kayma + 7);
  const gunBos = gorunum === "gun" && gunler.length === 0;
  const haftaBasi = gunEkle(gundeSecili, -((haftaGunu(gundeSecili) + 6) % 7));
  const serit = Array.from({ length: 7 }, (_, i) => gunEkle(haftaBasi, i));

  const hatirla = (x: Satir, bolum: string, sira: number) => (r: EylemSonucu) =>
    setYapilan((m) => {
      const { [x.kayitNo]: _, ...kalan } = m;
      return r === "tamam" ? { ...kalan, [x.kayitNo]: { satir: x, bolum, gun: gunIso, sira } } : kalan;
    });
  /** The open rows of a part of the page, then the ones finished here that the sheet no longer lists as open. */
  const yapilanlarla = (bolum: string, acik: readonly Satir[]): { satir: Satir; yapildi: boolean }[] => {
    const liste = acik.map((satir) => ({ satir, yapildi: false }));
    // A finished row stays where it was: a row that jumps away under the hand makes the next tick land on another görev.
    for (const y of Object.values(yapilan).filter((y) => y.bolum === bolum && !acik.some((a) => a.kayitNo === y.satir.kayitNo)).sort((a, b) => a.sira - b.sira))
      liste.splice(Math.min(y.sira, liste.length), 0, { satir: y.satir, yapildi: true });
    return liste;
  };

  // the next hearing of the whole page: the first one still to come (a passed hour with no result waits for its result instead)
  const bekleyenMi = (x: Satir, gun: string): boolean => gun === gunIso && bugunuBol([x], gunIso, simdi).bekleyen.length > 0;
  const siradaki = (() => {
    const an = yerelSaat(simdi);
    for (const g of h.gunler) {
      for (const x of g.satirlar) {
        if (x.tur !== "durusma" && !(x.tur === "arabuluculuk" && !x.kayitNo.toUpperCase().startsWith("G-"))) continue;
        if (g.gun === gunIso && (bekleyenMi(x, g.gun) || (x.saat !== "" && x.saat < an))) continue;
        return x.kayitNo;
      }
    }
    return "";
  })();

  /** One line of the flow: the hour, the title, a plain kind line, then the round tick (and the pill of a waiting result). */
  function akisSatiri(x: Satir, bolum: string, yapildi: boolean, sira: number) {
    const bekliyor = !yapildi && bekleyenMi(x, bolum);
    const sirada = !yapildi && x.kayitNo === siradaki && !bekliyor;
    const kim = filtre === "herkes" && x.sorumlu ? x.sorumlu : "";
    const tur = TUR_ETIKET[x.tur === "arabuluculuk" && x.kayitNo.toUpperCase().startsWith("G-") ? "toplanti" : x.tur];
    const alt = yapildi ? `Tamamlandı ${trGun(yapilan[x.kayitNo]?.gun ?? gunIso).slice(0, 5)}` : [sirada ? "Sıradaki duruşma" : tur, x.alt].filter((t) => t !== "").join(" · ");
    const adres = x.dosya ? `#dosyalar?k=${encodeURIComponent(x.dosya)}` : undefined;
    return (
      <li key={`${x.tur}-${x.kayitNo}`} className={`ak-satir ak-t-${TUR_KUTU[x.tur].ton}${yapildi ? " bitti" : ""}${sirada ? " ak-siradaki" : ""}`}>
        <span className="ak-saat num">{x.saat || ""}</span>
        <span className="ak-kutu" aria-hidden="true"><Ikon ad={TUR_KUTU[x.tur].ikon} /></span>
        <span className="ak-orta">
          {adres ? <a className="ak-baslik" href={adres}>{x.baslik}</a> : <span className="ak-baslik">{x.baslik}</span>}
          <span className="ak-alt"><MetaSatiri metin={alt} /></span>
        </span>
        <span className="ak-sag">
          <SatirBuroIsareti dosya={x.dosya} />
          {kim ? <span className="ak-k ak-k-kisi"><KisiAvatar kisi={kim} boyut="sm" /></span> : null}
          {bekliyor ? <span className="ak-k ak-k-uc"><Rozet ton="orange">Sonuç bekliyor</Rozet></span> : null}
          {sirada && adres ? <span className="ak-k ak-k-uc"><a className="btn sm ak-ac" href={adres}>Dosyayı aç</a></span> : null}
          <KayitEylemleri sade tur={eylemTuru(x)} kayitNo={x.kayitNo} baslik={x.baslik} {...(x.dosya ? { dosya: x.dosya } : {})} yapildi={yapildi} simdi={simdi} onDegisti={hatirla(x, bolum, sira)} />
        </span>
      </li>
    );
  }

  function gunBolumu(g: (typeof h.gunler)[number], basli = gorunum !== "gun") {
    const liste = yapilanlarla(g.gun, g.satirlar);
    const bekNo = g.gun === gunIso ? new Set(bugunuBol(liste.map((y) => y.satir), gunIso, simdi).bekleyen.map((r) => r.kayitNo)) : new Set<string>();
    // a hearing that waits for its result comes first today
    const sirali = [...liste.filter((y) => bekNo.has(y.satir.kayitNo)), ...liste.filter((y) => !bekNo.has(y.satir.kayitNo))];
    const ad = `${g.etiket ? `${g.etiket} · ` : ""}${gunAdi(g.gun)} ${gunNo(g.gun)} ${ayAdi(g.gun)}`;
    const baslikMetni = g.etiket ? `${g.etiket}` : gunAdi(g.gun);
    const bilgi = `${g.etiket ? `${gunAdi(g.gun)} ` : ""}${gunNo(g.gun)} ${ayAdi(g.gun)}`;
    return (
      <section key={g.gun} id={`bg-gun-${g.gun}`} className="ak-gun" aria-label={ad}>
        {basli ? <h3 className="ak-gun-h">{baslikMetni}<span className="ak-gun-bilgi">{bilgi}</span></h3> : null}
        <ul className="ak-liste">{sirali.map((y, i) => akisSatiri(y.satir, g.gun, y.yapildi, i))}</ul>
      </section>
    );
  }

  // under a day: the days after it that have work, so a short day does not leave the coming ones out of sight
  const gelecek = gorunum === "gun" ? h.gunler.filter((g) => g.gun > gundeSecili && yapilanlarla(g.gun, g.satirlar).length > 0) : [];

  // empty days are not blocks of their own: runs of them are one quiet row, today always shows (2.22.1)
  const bloklar = gunBos
    ? bosGunGrupla([{ gun: gundeSecili, dolu: false }], gunIso)
    : bosGunGrupla(gunler.map((g) => ({ gun: g.gun, dolu: yapilanlarla(g.gun, g.satirlar).length > 0 })), gunIso);

  // ---- the attention list ----
  const ogeler: DikkatOgesi[] = [];
  const kapatilan = kapatilanOku(kim);
  const sonuclar = eskiler.filter((x) => !kapatilan.has(satirKimligi(x)));
  const kapat = (x: (typeof eskiler)[number]) => {
    kapatilanEkle(kim, satirKimligi(x));
    setKapatma((n) => n + 1);
    window.dispatchEvent(new Event(BUGUN_FILTRE_OLAYI));
  };
  for (const x of sonucAcik ? sonuclar : sonuclar.slice(0, ILK))
    ogeler.push({ id: x.id, ikon: "durusma", ton: "orange", baslik: "Duruşma sonucunu gir", alt: x.alt, dosya: x.dosya, durum: { metin: "Sonuç bekliyor", ton: "orange" }, href: x.dosya ? `#dosyalar?k=${encodeURIComponent(x.dosya)}` : "#takvim", eylem: <button type="button" className="btn ghost icon" aria-label="Tamam" title="Tamam" onClick={() => kapat(x)}><Ikon ad="kapat" /></button> });
  if (sonuclar.length > ILK) ogeler.push({ id: "sonuc-daha", ikon: "durusma", ton: "grey", baslik: sonucAcik ? "Daha az göster" : `${sonuclar.length - ILK} sonuç daha`, acik: sonucAcik, onClick: () => setSonucAcik((a) => !a) });
  const gecikenListe = yapilanlarla("geciken", gecikenAcik ? h.geciken : h.geciken.slice(0, ILK));
  gecikenListe.forEach((y, i) => {
    const x = y.satir;
    ogeler.push({ dosya: x.dosya, id: `geciken-${x.kayitNo}`, ikon: "saat", ton: "red", baslik: x.baslik, alt: y.yapildi ? `Tamamlandı ${trGun(yapilan[x.kayitNo]?.gun ?? gunIso).slice(0, 5)}` : x.alt, ...(y.yapildi ? {} : { durum: { metin: "Gecikti", ton: "red" as const } }), ...(x.dosya ? { href: `#dosyalar?k=${encodeURIComponent(x.dosya)}` } : {}), eylem: <KayitEylemleri sade tur={eylemTuru(x)} kayitNo={x.kayitNo} baslik={x.baslik} {...(x.dosya ? { dosya: x.dosya } : {})} yapildi={y.yapildi} simdi={simdi} onDegisti={hatirla(x, "geciken", i)} /> });
  });
  if (h.geciken.length > ILK) ogeler.push({ id: "geciken-daha", ikon: "saat", ton: "grey", baslik: gecikenAcik ? "Daha az göster" : `${h.geciken.length - ILK} geciken iş daha`, acik: gecikenAcik, onClick: () => setGecikenAcik((a) => !a) });
  const gozdenVar = h.gozdenGecir.length > 0 || Object.values(yapilan).some((y) => y.bolum === "gozden");
  if (gozdenVar) {
    ogeler.push({ id: "gozden", ikon: "arsiv", ton: "grey", baslik: `${h.gozdenGecir.length} iş gözden geçirilecek`, alt: "Duruşması geçmiş gecikmiş işler", acik: gozdenAcik, onClick: () => setGozdenAcik((a) => !a) });
    if (gozdenAcik)
      yapilanlarla("gozden", h.gozdenGecir).forEach((y, i) => {
        const x = y.satir;
        ogeler.push({ dosya: x.dosya, id: `gozden-${x.kayitNo}`, girinti: true, ikon: "gorev", ton: "grey", baslik: x.baslik, alt: y.yapildi ? `Tamamlandı ${trGun(yapilan[x.kayitNo]?.gun ?? gunIso).slice(0, 5)}` : x.alt, ...(x.dosya ? { href: `#dosyalar?k=${encodeURIComponent(x.dosya)}` } : {}), eylem: <KayitEylemleri sade tur={eylemTuru(x)} kayitNo={x.kayitNo} baslik={x.baslik} {...(x.dosya ? { dosya: x.dosya } : {})} yapildi={y.yapildi} simdi={simdi} onDegisti={hatirla(x, "gozden", i)} /> });
      });
  }
  // what waits, by name: the first two tables and a count of the rest, from the same data the Resmî tablolar band uses
  const oranBekleyenAdlari = (() => {
    const adlar = (oranOzeti?.tablolar ?? []).filter((t) => t.bekleyen > 0).map((t) => tabloAdi(t.ad));
    if (adlar.length === 0) return "Karar bekleyen oranlar";
    return adlar.length <= 2 ? adlar.join(" ve ") : `${adlar.slice(0, 2).join(", ")} ve ${adlar.length - 2} tablo daha`;
  })();
  if (yonetici && oranSayisi > 0) ogeler.push({ id: "oran", ikon: "hesap", ton: "blue", baslik: `${oranSayisi} resmî oran önerisi`, alt: oranBekleyenAdlari, onClick: oranKarariniAc });
  else if (!yonetici) {
    const adlar = (oranOzeti?.tablolar ?? []).filter((t) => t.bekleyen > 0).map((t) => tabloAdi(t.ad));
    if (adlar.length > 0) ogeler.push({ id: "oran-uye", ikon: "hesap", ton: "blue", baslik: "Resmî oranlar onay bekliyor", alt: `${adlar.join(", ")}: hesaplar onaylanan son değeri kullanır`, href: "#hukuk?s=resmi" });
  }
  for (const u of vekaletler) ogeler.push({ id: `vekalet-${u.muvekkil}`, ikon: "file", ton: "orange", baslik: `Vekaletname · ${u.ad}`, alt: `${u.kalan < 0 ? "süresi doldu" : `${u.kalan} gün kaldı`} · ${gunMetni(u.sonGun)}`, ...(u.kalan < 0 ? { durum: { metin: "Süresi doldu", ton: "red" as const } } : {}), href: `#dosyalar?m=${encodeURIComponent(u.muvekkil)}&s=vekaletname` });
  if (yonetici && h.veriBulgu > 0) ogeler.push({ id: "veri", ikon: "bilgi", ton: "grey", baslik: `${h.veriBulgu} veri bulgusu`, alt: "Ayarlar › Veri ve bakım", href: "#ayarlar?g=veri" });
  if (anahtarMetni !== "") ogeler.push({ id: "anahtar", ikon: "uyari", ton: "orange", baslik: anahtarMetni, alt: "Ayarlar › Asistan", href: grupAdresi("asistan") });
  // the heading's number is the very sum the side menu shows (one function, `dikkatToplami`), not the count of the lines drawn
  const dikkatSayisi = dikkatToplami({ sonuc: sonuclar.length, geciken: h.geciken.length, gozden: h.gozdenGecir.length, oran: yonetici ? oranSayisi : 0, oranUye: yonetici ? 0 : (oranOzeti?.tablolar ?? []).filter((t) => t.bekleyen > 0).length, vekalet: vekaletler.length, veri: yonetici ? h.veriBulgu : 0, anahtar: anahtarMetni !== "" });

  // Hukuki gündem: today and the last two weeks, newest day first, the titles that concern the office; at most GUNDEM_SINIR of them
  const gundemGunleri = (() => {
    let kalan = GUNDEM_SINIR;
    return gazete.gunler.flatMap((d) => {
      const m = d.maddeler.slice(0, Math.max(0, kalan));
      kalan -= m.length;
      return m.length > 0 ? [{ gun: d.gun, maddeler: m }] : [];
    });
  })();

  const geri = gorunum === "gun" ? gunEkle(gundeSecili, -7) : "";
  const ileri = gorunum === "gun" ? gunEkle(gundeSecili, 7) : "";
  const geriYok = gorunum === "gun" ? haftaBasi <= ilkGun : kayma === 0;
  const ileriYok = gorunum === "gun" ? gunEkle(haftaBasi, 7) > sonGun : kayma + 7 > veriGunleri.length - 1;
  const ilerle = (yon: -1 | 1) => {
    if (gorunum === "gun") setSecilen(yon < 0 ? (geri < ilkGun ? ilkGun : geri) : ileri > sonGun ? sonGun : ileri);
    else setKayma((k) => Math.max(0, k + 7 * yon));
  };

  return (
    <div className="page bugun">
      <SayfaBasligi
        baslik={`${selam(simdi)}, ${veri.ad}`}
        ustSatir={tamTarih(gunIso)}
        sinif="bg-baslik"
        eylemler={
          <>
            <Segment etiket="Görünüm" tur="secim" secenekler={GORUNUMLER} deger={gorunum} onDegis={gorunumDegis} />
            <span className="bg-gezin">
              <Dugme tur="simge" ikon="chevL" etiket="Önceki" disabled={geriYok} onClick={() => ilerle(-1)} />
              {gorunum === "gun" ? (
                <span className="bg-serit-gun" role="group" aria-label="Gün seçimi">
                  {serit.map((g) => {
                    const var_ = g >= ilkGun && g <= sonGun;
                    return (
                      <button key={g} type="button" className={`bg-sg${g < gunIso ? " gecmis" : ""}${g === gunIso ? " bugun" : ""}`} aria-pressed={g === gundeSecili} disabled={!var_} onClick={() => setSecilen(g)}>
                        <span className="bg-sg-h" aria-hidden="true">{gunBasHarfi(g)}</span>
                        <span className="sr-only">{`${gunAdi(g)} ${Number(gunNo(g))} ${ayAdi(g)}`}</span>
                        <span className="bg-sg-n" aria-hidden="true">{Number(gunNo(g))}</span>
                      </button>
                    );
                  })}
                </span>
              ) : null}
              <Dugme tur="simge" ikon="chevR" etiket="Sonraki" disabled={ileriYok} onClick={() => ilerle(1)} />
            </span>
            <Segment etiket="Kimin işleri" tur="secim" secenekler={[{ id: "benim", ad: "Benim" }, { id: "herkes", ad: "Herkes" }]} deger={filtre} onDegis={(f) => secimDegis(f === "benim" ? "benim" : "herkes")} />
          </>
        }
      />
      {buro.secili && otekiSayisi > 0 ? (
        <p className="ust-serit" role="status">
          <span>Yalnız {buro.secili.ad} gösteriliyor. Öteki bürolarda bugünkü ve gecikmiş {otekiSayisi} iş var.</span>
          <button type="button" className="btn sm" onClick={() => buroSec("")}>Hepsini göster</button>
        </p>
      ) : null}
      <MakineKarti />
      <div className={`bg-cols${dikkatKapali ? " dikkat-kapali" : ""}`}>
        <div className="bg-sol" id="bg-ajanda">
          <section className="ak" aria-label="Ajanda">
            {bloklar.map((b) => (b.tur === "gun" ? gunBolumu(gunler.find((g) => g.gun === b.gun)!) : <BosGunSatiri key={b.tur === "bos" ? b.gunler[0] : b.gun} blok={b} />))}
          </section>
        </div>
        <DikkatBekleyenler ogeler={ogeler} sayi={dikkatSayisi} kapali={dikkatKapali} onKapali={setDikkatKapali} />
        {gelecek.length > 0 ? (
          <section className="ak bg-gelecek" aria-label="Önümüzdeki günler">
            <h2 className="bg-gelecek-h">Önümüzdeki günler</h2>
            {gelecek.map((g) => gunBolumu(g, true))}
          </section>
        ) : null}
      </div>
      <HukukiGundem faz={gazete.faz} metin={gazete.faz === "hata" ? gazete.metin : ""} gunler={gundemGunleri} />
    </div>
  );
}
