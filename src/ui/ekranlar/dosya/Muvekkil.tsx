import { KisiEtiketi } from "../../app/KisiAvatar";
import { VekaletKarti } from "./VekaletKarti";
import { Ikon } from "../../app/Ikon";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { durumTonu } from "../../../alan/dosya/sorguListe";
import { birlesmisBul, muvekkilBul, pasifMi, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { bugun } from "../../../cekirdek/tarih";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { zamanIso } from "../../../alan/takvim/sorgular";
import { muvekkilMalisi } from "../../../oturum/maliVeri";
import { useYeni } from "../../app/yeniBaglam";
import { Sekmeler, type SekmeTanimi } from "../../ds/ayarParcalari";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { BirlestirPenceresi } from "../ayarlar/BirlestirPenceresi";
import { EYLEM_IKONU, KAYIT_IKONU } from "../../ikonHaritasi";
import { AcilirMenu, MenuAyirac, MenuOgesi } from "../ortak/AcilirMenu";
import { klasorAdresi } from "./DriveListesi";
import { NedenFormu } from "./NedenFormu";
import { BilgilerSekmesi } from "./MuvekkilBilgiler";
import { GenelSekmesi } from "./MuvekkilGenel";
import { MaliSekmesi } from "./MuvekkilMali";
import { donemOku, maliOzetleri, type MuvDonem } from "./MuvekkilMaliVeri";
import { Iletisim } from "./MuvekkilParca";
import { BelgelerSekmesi, DosyalarSekmesi, IsSekmesi, TakvimSekmesi } from "./MuvekkilSekmeleri";
import { Serit } from "./MuvekkilSerit";
import { muvekkilOzeti } from "./MuvekkilVeri";
import { YAZMA_YOK_NEDENI } from "../../kayitDurumu";
import { Kapsul, ListeKarti, ListeSatiri } from "../../ds";
import { alindi } from "../../../oturum/kayitSonucu";
import { SorumluPenceresi } from "./SorumluPenceresi";
import { BuroPenceresi } from "./BuroPenceresi";

const YAZMA_KAPALI = YAZMA_YOK_NEDENI;

type Sekme = "genel" | "dosyalar" | "is" | "takvim" | "belgeler" | "mali" | "bilgiler";
const SEKME_ID: readonly Sekme[] = ["genel", "dosyalar", "is", "takvim", "belgeler", "mali", "bilgiler"];

/** The open tab as the address holds it (`#dosyalar?m=M-0042&s=is`); the first tab, Genel, is the plain address. */
const sekmeOku = (hash: string): Sekme => {
  const s = new URLSearchParams(hash.split("?")[1] ?? "").get("s");
  return SEKME_ID.find((x) => x === s) ?? "genel";
};
/** The address of a tab; the Mali tab also keeps its period (`&d=buYil`). */
export const muvekkilAdresi = (no: string, s: Sekme, d: MuvDonem): string => `#dosyalar?m=${encodeURIComponent(no)}${s === "genel" ? "" : `&s=${s}`}${s === "mali" ? `&d=${d}` : ""}`;

const YENI_IKONU = { Dosya: KAYIT_IKONU.klasor, Tahsilat: KAYIT_IKONU.tahsilat, Masraf: KAYIT_IKONU.masraf, Görev: KAYIT_IKONU.gorev, Not: KAYIT_IKONU.not } as const;
const YENI_KALEMLER =[["Dosya", "Dosya"], ["Tahsilat", "Tahsilat"], ["Masraf", "Masraf"], ["Görev", "Görev"], ["Not", "Not"]] as const;
const TUR_ETIKETI: Record<string, string> = { "Gerçek kişi": "Kişi", "Tüzel kişi": "Şirket" };

/**
 * A client's page: everything about one müvekkil at once. The header (name, chips, next date, contact, Drive folder, "Yeni",
 * "⋯"), one strip of five cards, and tabs: Genel, Dosyalar, İş, Takvim, Belgeler, Mali, Bilgiler. The address keeps the open tab
 * and the Mali period. A merged client shows where it went and offers no actions.
 */
export function MuvekkilSayfa({ no, okuma, simdi }: { no: string; okuma: OfisIzgara | null; simdi: Date }) {
  const m = muvekkilBul(okuma, no);
  const birlesmis = m ? null : birlesmisBul(okuma, no);
  const o = useOturum();
  const komut = useKomut();
  const yeni = useYeni();
  const [sekme, setSekme] = useState<Sekme>(() => sekmeOku(location.hash));
  const [donem, setDonem] = useState<MuvDonem>(() => donemOku(location.hash));
  const [form, setForm] = useState(false);
  const yonetici = useYonetici();
  const [birlestir, setBirlestir] = useState(false);
  const [sorumluFormu, setSorumluFormu] = useState(false);
  const [buroFormu, setBuroFormu] = useState(false);
  const [kaldirFormu, setKaldirFormu] = useState(false);
  const sekmeKutusu = useRef<HTMLDivElement>(null);
  const gun = bugun(simdi);
  const kayit = m?.kayit ?? no;
  const zaman = zamanIso(simdi);
  const ozet = useMemo(() => muvekkilOzeti(okuma, kayit, gun, zaman), [okuma, kayit, gun, zaman]);
  const mali = useMemo(() => (o.magaza ? muvekkilMalisi(o.magaza, kayit, gun) : null), [o.magaza, kayit, gun]);
  const ozetleri = useMemo(() => (mali ? maliOzetleri(mali.girdi, kayit, gun) : null), [mali, kayit, gun]);
  const takim = o.magaza?.baglanti?.ekip;
  const ekip = useMemo(() => (takim ?? []).map((e) => ({ kisa: e.kisa, ad: e.ad })), [takim]);

  useEffect(() => {
    const oku = () => {
      setSekme(sekmeOku(location.hash));
      setDonem(donemOku(location.hash));
    };
    oku();
    window.addEventListener("hashchange", oku);
    return () => window.removeEventListener("hashchange", oku);
  }, [no]);

  if (birlesmis) {
    return (
      <div className="split dosya-split muv-page">
        <div className="pane grow dosya-main">
          <div className="dosya-in">
            <div className="dyh-ad">
              <a className="dyh-geri" href="#muvekkiller"><Ikon ad="chevL" sm />Müvekkiller</a>
              <h2 className="dyh-baslik muv-baslik" title={gorunenTaraf(birlesmis.ad)}>{gorunenTaraf(birlesmis.ad) || no}</h2>
              <p className="dyh-olgu"><Kapsul ton="tas">Birleştirildi</Kapsul><span className="num">{no}</span></p>
            </div>
            <p className="muv-uyari muv-birlesti" role="status">
              {birlesmis.hedef ? <>Bu kayıt <a href={`#dosyalar?m=${encodeURIComponent(birlesmis.hedef)}`}>{birlesmis.hedef}</a> ile birleştirildi.</> : "Bu kayıt başka bir kayıtla birleştirildi."} Dosyalar, işler ve mali kayıtlar orada görünür.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!m) {
    return (
      <div className="page">
        <div className="empty kartta">
          <h3>Kayıt bulunamadı</h3>
          <p>Bu kayıt no okunan kayıtlarda yok.</p>
          <a className="btn" href="#muvekkiller">Müvekkillere dön</a>
        </div>
      </div>
    );
  }

  const yazabilir = o.magaza !== null && o.profil !== null;
  const pasif = pasifMi(m.durum ?? "");
  const sekmeler: SekmeTanimi[] = [
    { id: "genel", ad: "Genel" },
    { id: "dosyalar", ad: "Dosyalar", sayi: ozet.dosyalar.length },
    { id: "is", ad: "İş", sayi: ozet.gorevler.filter((g) => !/^(tamam|yapıld|iptal)/i.test(g.durum.trim().toLocaleLowerCase("tr"))).length },
    { id: "takvim", ad: "Takvim", sayi: ozet.takvim.length },
    { id: "belgeler", ad: "Belgeler" },
    ...(mali ? [{ id: "mali", ad: "Mali" }] : []),
    { id: "bilgiler", ad: "Bilgiler" },
  ];
  // a tab the address names but the page does not offer (Mali without the gelir file) falls back to the first
  const acik: Sekme = sekmeler.some((s) => s.id === sekme) ? sekme : "genel";
  const sec = (id: string, d: MuvDonem = donem) => {
    const s = id as Sekme;
    setSekme(s);
    history.replaceState(null, "", muvekkilAdresi(no, s, d));
  };
  const donemSec = (d: MuvDonem) => {
    setDonem(d);
    history.replaceState(null, "", muvekkilAdresi(no, "mali", d));
  };
  // arrow keys, Home and End walk the tabs
  const oklar = (e: KeyboardEvent) => {
    const i = sekmeler.findIndex((s) => s.id === acik);
    const git = e.key === "ArrowRight" ? (i + 1) % sekmeler.length : e.key === "ArrowLeft" ? (i - 1 + sekmeler.length) % sekmeler.length : e.key === "Home" ? 0 : e.key === "End" ? sekmeler.length - 1 : -1;
    if (git < 0 || !(e.target as HTMLElement).closest('[role="tab"]')) return;
    e.preventDefault();
    sec(sekmeler[git]?.id ?? "genel");
    requestAnimationFrame(() => sekmeKutusu.current?.querySelectorAll<HTMLElement>('[role="tab"]')[git]?.focus());
  };
  const bekleyen = ozet.takvim.find((x) => x.bekliyor);
  const siradaki = ozet.takvim.find((x) => !x.bekliyor);
  const yeniKalem = ([kalem, ad]: readonly [string, string], kapat: () => void) => (
    <MenuOgesi key={kalem} ikon={YENI_IKONU[kalem as keyof typeof YENI_IKONU]} onClick={() => { kapat(); yeni.ac(kalem, { muvekkil: kayit }); }}>{ad}</MenuOgesi>
  );

  return (
    <div className="split dosya-split muv-page">
      {form ? (
        <NedenFormu
          baslik="Müvekkili pasif yap"
          dugme="Pasif yap"
          tehlike
          mesgul={komut.calisiyor}
          onGonder={async (neden) => {
            const y = await komut.calistir("muvekkilPasifYap", { m: kayit, neden });
            return alindi(y);
          }}
          onKapat={() => setForm(false)}
        />
      ) : null}
      {birlestir ? <BirlestirPenceresi ilk={kayit} onKapat={() => setBirlestir(false)} /> : null}
      {sorumluFormu ? <SorumluPenceresi tur="muvekkil" no={kayit} simdiki={m.sorumlu ?? ""} onKapat={() => setSorumluFormu(false)} /> : null}
      {kaldirFormu ? (
        <NedenFormu
          baslik="Yanlış açılan müvekkili kaldır"
          dugme="Kaldır"
          tehlike
          kelime="SİL"
          uyari="Yalnız hiçbir dosyası ve kaydı olmayan bir müvekkil kaldırılabilir; çalışmadığınız birini Pasif yapın."
          mesgul={komut.calisiyor}
          onGonder={async (neden) => {
            const y = await komut.calistir("muvekkilSil", { kayitNo: kayit, neden, onayKelimesi: "SİL" });
            if (alindi(y)) location.hash = "#muvekkiller";
            return alindi(y);
          }}
          onKapat={() => setKaldirFormu(false)}
        />
      ) : null}
      {buroFormu ? <BuroPenceresi tur="muvekkil" no={kayit} simdiki={m.buro ?? ""} onKapat={() => setBuroFormu(false)} /> : null}
      <div className="pane grow dosya-main">
        <div className="dosya-in">
          <div className="dyh">
          <div className="dyh-kafa">
          <div className="dyh-ust">
            <div className="dyh-ad">
              <a className="dyh-geri" href="#muvekkiller"><Ikon ad="chevL" sm />Müvekkiller</a>
              <h2 className="dyh-baslik muv-baslik" title={gorunenTaraf(m.ad ?? "")}>{gorunenTaraf(m.ad ?? "")}</h2>
            </div>
            <div className="dyh-araclar">
              <AcilirMenu etiket="Yeni" ad="Bu müvekkile yeni kayıt" sinif="btn bw-caret" devre={!yazabilir} {...(yazabilir ? {} : { baslik: YAZMA_KAPALI })}>
                {(kapat) => <>{YENI_KALEMLER.map((k) => yeniKalem(k, kapat))}</>}
              </AcilirMenu>
              {m.drive ? <a className="btn dyh-drive" href={klasorAdresi(m.drive)} target="_blank" rel="noopener"><Ikon ad="folder" sm />Drive klasörü</a> : null}
              <AcilirMenu etiket="Diğer işlemler" ikon="more" sinif="btn icon dyh-daha" baslik="Diğer işlemler">
                {(kapat) => (
                  <>
                    {m.drive ? <MenuOgesi ikon={KAYIT_IKONU.drive} href={klasorAdresi(m.drive)} yeniSekme onClick={() => kapat()}>Klasörü aç</MenuOgesi> : null}
                    <MenuOgesi ikon={EYLEM_IKONU.duzenle} devre={!yazabilir} {...(yazabilir ? {} : { baslik: YAZMA_KAPALI })} onClick={() => { kapat(); setSorumluFormu(true); }}>Sorumluyu değiştir</MenuOgesi>
                    <MenuOgesi ikon={EYLEM_IKONU.duzenle} devre={!yazabilir} {...(yazabilir ? {} : { baslik: YAZMA_KAPALI })} onClick={() => { kapat(); setBuroFormu(true); }}>Büroyu değiştir</MenuOgesi>
                    {yonetici ? <MenuOgesi ikon={EYLEM_IKONU.birlestir} devre={!yazabilir} {...(yazabilir ? {} : { baslik: YAZMA_KAPALI })} onClick={() => { kapat(); setBirlestir(true); }}>Başka bir kayıtla birleştir…</MenuOgesi> : null}
                    {yonetici || m.drive ? <MenuAyirac /> : null}
                    {(m.durum ?? "").trim() === "Aday" || pasif ? null : <MenuOgesi ikon={EYLEM_IKONU.duzenle} devre={!yazabilir || komut.calisiyor} {...(yazabilir ? {} : { baslik: YAZMA_KAPALI })} onClick={() => { kapat(); void komut.calistir("muvekkilAdayYap", { m: kayit }); }}>Aday yap</MenuOgesi>}
                    {(m.durum ?? "").trim() === "Aday" ? <MenuOgesi ikon={EYLEM_IKONU.yenile} devre={!yazabilir || komut.calisiyor} {...(yazabilir ? {} : { baslik: YAZMA_KAPALI })} onClick={() => { kapat(); void komut.calistir("muvekkilAktifYap", { m: kayit }); }}>Aktif yap</MenuOgesi> : null}
                    {pasif ? (
                      <MenuOgesi ikon={EYLEM_IKONU.yenile} devre={!yazabilir || komut.calisiyor} {...(yazabilir ? {} : { baslik: YAZMA_KAPALI })} onClick={() => { kapat(); void komut.calistir("muvekkilAktifYap", { m: kayit, neden: "" }); }}>Etkin yap</MenuOgesi>
                    ) : (
                      <MenuOgesi ikon={EYLEM_IKONU.arsivle} tehlikeli devre={!yazabilir} {...(yazabilir ? {} : { baslik: YAZMA_KAPALI })} onClick={() => { kapat(); setForm(true); }}>Pasif yap</MenuOgesi>
                    )}
                    <MenuAyirac />
                    <MenuOgesi ikon={EYLEM_IKONU.arsivle} tehlikeli devre={!yazabilir} {...(yazabilir ? {} : { baslik: YAZMA_KAPALI })} onClick={() => { kapat(); setKaldirFormu(true); }}>Yanlış açılan müvekkili kaldır</MenuOgesi>
                  </>
                )}
              </AcilirMenu>
            </div>
          </div>
              <p className="dyh-olgu">
                {/* owner 26.11: the normal state (Aktif) shows nothing, like Derdest on a dosya page */}
                {m.durum && m.durum.trim().toLocaleLowerCase("tr") !== "aktif" ? <Kapsul ton={durumTonu(m.durum)}>{m.durum}</Kapsul> : null}
                <span className="num">{kayit}</span>
                {m.tur ? <span>{TUR_ETIKETI[m.tur] ?? m.tur}</span> : null}
                {m.buro ? <span>{m.buro}</span> : null}
                {m.sorumlu ? (
                  <KisiEtiketi kisi={m.sorumlu} boyut="xs" />
                ) : null}
              </p>
              <Iletisim telefon={m.telefon ?? ""} eposta={m.eposta ?? ""} />
          </div>
          {bekleyen ? (
            <ListeKarti etiket="Sıradaki" sinif="dyh-sira">
              <ListeSatiri sinif="dyh-siradaki dyh-bekliyor" ton="durusma" baslik={bekleyen.ne} alt={`${bekleyen.zaman} · ${bekleyen.dosya}`} href={`#dosyalar?k=${encodeURIComponent(bekleyen.dosya)}`} />
            </ListeKarti>
          ) : null}
          {siradaki ? (
            <ListeKarti etiket="Sıradaki" sinif="dyh-sira">
              <ListeSatiri sinif="dyh-siradaki" ton={siradaki.tur === "durusma" ? "durusma" : "sure"} baslik={`Sıradaki: ${siradaki.ne}`} alt={siradaki.dosya} sag={<Kapsul ton={siradaki.tur === "durusma" ? "durusma" : "sure"}>{siradaki.zaman}</Kapsul>} href={`#dosyalar?k=${encodeURIComponent(siradaki.dosya)}`} />
            </ListeKarti>
          ) : null}
          </div>
          <Serit ozet={ozet} mali={ozetleri} masraf={mali?.masraf != null} onSec={(id) => sec(id)} />
          <div ref={sekmeKutusu} className="dy-sekmeler" onKeyDown={oklar}>
            <Sekmeler etiket="Müvekkil sekmeleri" sekmeler={sekmeler} secili={acik} onSec={(id) => sec(id)} />
          </div>
          <div className="tab-body" role="tabpanel">
            {acik === "genel" ? <GenelSekmesi ozet={ozet} mali={mali} ozetleri={ozetleri} simdi={simdi} onSekme={(id) => sec(id)} /> : null}
            {acik === "dosyalar" ? <DosyalarSekmesi ozet={ozet} ekip={ekip} simdi={simdi} /> : null}
            {acik === "is" ? <IsSekmesi ozet={ozet} muvekkil={kayit} simdi={simdi} /> : null}
            {acik === "takvim" ? <TakvimSekmesi ozet={ozet} simdi={simdi} /> : null}
            {acik === "belgeler" ? <BelgelerSekmesi ozet={ozet} muvekkil={kayit} drive={m.drive ?? ""} simdi={simdi} /> : null}
            {acik === "mali" && mali ? <MaliSekmesi mali={mali} no={kayit} ad={m.ad ?? ""} donem={donem} onDonem={donemSec} yazabilir={yazabilir} bugun={gun} /> : null}
            {acik === "bilgiler" ? <><VekaletKarti no={kayit} /><BilgilerSekmesi m={m} no={kayit} /></> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
