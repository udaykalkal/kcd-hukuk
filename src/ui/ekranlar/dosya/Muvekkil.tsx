import { useGeri } from "../../app/geri";
import { KisiEtiketi } from "../../app/KisiAvatar";
import { useVekaletler, VekaletSekmesi } from "./VekaletKarti";
import { Ikon } from "../../app/Ikon";
import { useEffect, useMemo, useState } from "react";
import { birlesmisBul, muvekkilBul, pasifMi, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { bugun, gunMetni } from "../../../cekirdek/tarih";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { zamanIso } from "../../../alan/takvim/sorgular";
import { muvekkilMalisi } from "../../../oturum/maliVeri";
import { type SegmentSecenegi, BasHarfler, Rozet, Sekmeler, tintOf } from "../../ds";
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
import { MuvekkilTopluRapor } from "./MuvekkilTopluRapor";
import { RAPOR_NOT_TURU } from "../../../servis/muvekkilRaporuKaydet";

const YAZMA_KAPALI = YAZMA_YOK_NEDENI;

type Sekme = "genel" | "dosyalar" | "is" | "takvim" | "belgeler" | "mali" | "bilgiler" | "vekaletname";
const SEKME_ID: readonly Sekme[] = ["genel", "dosyalar", "is", "takvim", "belgeler", "mali", "bilgiler", "vekaletname"];

/** The open tab as the address holds it (`#dosyalar?m=M-0042&s=is`); the first tab, Genel, is the plain address. */
const sekmeOku = (hash: string): Sekme => {
  const s = new URLSearchParams(hash.split("?")[1] ?? "").get("s");
  return SEKME_ID.find((x) => x === s) ?? "genel";
};
/** The address of a tab; the Mali tab also keeps its period (`&d=buYil`). */
export const muvekkilAdresi = (no: string, s: Sekme, d: MuvDonem): string => `#dosyalar?m=${encodeURIComponent(no)}${s === "genel" ? "" : `&s=${s}`}${s === "mali" ? `&d=${d}` : ""}`;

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
  const [sekme, setSekme] = useState<Sekme>(() => sekmeOku(location.hash));
  const [donem, setDonem] = useState<MuvDonem>(() => donemOku(location.hash));
  const [form, setForm] = useState(false);
  const yonetici = useYonetici();
  const [birlestir, setBirlestir] = useState(false);
  const [sorumluFormu, setSorumluFormu] = useState(false);
  const [buroFormu, setBuroFormu] = useState(false);
  const [raporFormu, setRaporFormu] = useState(false);
  const [kaldirFormu, setKaldirFormu] = useState(false);
  const geri = useGeri({ href: "#muvekkiller", ad: "Müvekkiller" });
  const gun = bugun(simdi);
  const kayit = m?.kayit ?? no;
  const vekaletSayisi = useVekaletler(kayit).length;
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
              <a className="dyh-geri" href={geri.href} onClick={geri.onClick}><Ikon ad="chevL" sm />{geri.ad}</a>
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
  const sekmeler: SegmentSecenegi[] = [
    { id: "genel", ad: "Genel" },
    { id: "dosyalar", ad: "Dosyalar", sayi: ozet.dosyalar.length },
    { id: "is", ad: "İş", sayi: ozet.gorevler.filter((g) => !/^(tamam|yapıld|iptal)/i.test(g.durum.trim().toLocaleLowerCase("tr"))).length },
    { id: "takvim", ad: "Takvim", sayi: ozet.takvim.length },
    { id: "belgeler", ad: "Belgeler" },
    ...(mali ? [{ id: "mali", ad: "Mali" }] : []),
    { id: "bilgiler", ad: "Bilgiler" },
    { id: "vekaletname", ad: "Vekâletname", sayi: vekaletSayisi },
  ];
  // a tab the address names but the page does not offer (Mali without the gelir file) falls back to the first
  const acik: Sekme = sekmeler.some((s) => s.id === sekme) ? sekme : "genel";
  const sec = (id: string, d: MuvDonem = donem) => {
    const s = id as Sekme;
    setSekme(s);
    history.replaceState(history.state, "", muvekkilAdresi(no, s, d));
  };
  const donemSec = (d: MuvDonem) => {
    setDonem(d);
    history.replaceState(history.state, "", muvekkilAdresi(no, "mali", d));
  };
  const bekleyen = ozet.takvim.find((x) => x.bekliyor);
  // the reports already put into the client's folder are the client's own notes of that kind
  const raporlar = ozet.notlar.filter((x) => x.tur === RAPOR_NOT_TURU && x.bagli.toUpperCase() === kayit.toUpperCase()).map((x) => x.tarih.slice(0, 10)).sort();
  const sonRapor = raporlar.length ? gunMetni(raporlar[raporlar.length - 1]!) : "";

  return (
    <div className="split dosya-split muv-page">
      {form ? (
        <NedenFormu
          baslik="Müvekkili pasif yap"
          dugme="Pasif yap"
          tehlike
          konu={{ ikon: KAYIT_IKONU.muvekkil, ton: "red", ad: m.ad ?? no }}
          kapanirKalir={{ baslik: "Değişir", kapanir: "Müvekkil Pasif olur; listelerde Pasif işaretiyle görünür.", kalir: "Dosyaları, belgeleri ve mali kayıtları silinmez." }}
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
          konu={{ ikon: KAYIT_IKONU.muvekkil, ton: "red", ad: m.ad ?? no }}
          kapanirKalir={{ baslik: "Kalkar", kapanir: "Müvekkil listeden kalkar.", kalir: "Başka hiçbir müvekkil, dosya ve kayıt etkilenmez." }}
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
      {raporFormu ? <MuvekkilTopluRapor no={kayit} ad={gorunenTaraf(m.ad ?? "")} yetkili={m.yetkili ?? ""} sorumlu={m.sorumlu ?? ""} drive={m.drive ?? ""} dosyalar={ozet.dosyalar} okuma={okuma} gun={gun} sonRapor={sonRapor} raporSayisi={raporlar.length} onKapat={() => setRaporFormu(false)} /> : null}
      <div className="pane grow dosya-main">
        <div className="dosya-in">
          <div className="dyh">
          <div className="dyh-kafa">
          <div className="dyh-ust">
            <div className="dyh-ad">
              <a className="dyh-geri" href={geri.href} onClick={geri.onClick}><Ikon ad="chevL" sm />{geri.ad}</a>
              <p className="dyh-numara">
                <BasHarfler ad={gorunenTaraf(m.ad ?? "")} ton={tintOf(kayit)} boyut="sm" />
                <span className="num">{[kayit, m.tur ? (TUR_ETIKETI[m.tur] ?? m.tur) : "", m.buro].filter(Boolean).join(" · ")}</span>
                {/* owner 26.11: the normal state (Aktif) shows nothing, like Derdest on a dosya page */}
                {m.durum && m.durum.trim().toLocaleLowerCase("tr") !== "aktif" ? <Rozet ton={/pasif/i.test(m.durum) ? "grey" : "orange"}>{m.durum}</Rozet> : null}
                {m.sorumlu ? <KisiEtiketi kisi={m.sorumlu} boyut="xs" /> : null}
              </p>
              <h2 className="dyh-baslik muv-baslik" title={gorunenTaraf(m.ad ?? "")}>{gorunenTaraf(m.ad ?? "")}</h2>
            </div>
            <div className="dyh-araclar">
                            <AcilirMenu etiket="Diğer işlemler" ikon="more" sinif="btn icon dyh-daha" baslik="Diğer işlemler">
                {(kapat) => (
                  <>
                    {ozet.dosyalar.length > 0 ? <MenuOgesi ikon={EYLEM_IKONU.yazdir} onClick={() => { kapat(); setRaporFormu(true); }}>Müvekkil raporu</MenuOgesi> : null}
                    {m.drive ? <MenuOgesi ikon={KAYIT_IKONU.drive} href={klasorAdresi(m.drive)} yeniSekme onClick={() => kapat()}>Drive klasörü</MenuOgesi> : null}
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
              <Iletisim telefon={m.telefon ?? ""} eposta={m.eposta ?? ""} />
          </div>
          {bekleyen ? (
            <ListeKarti etiket="Sıradaki" sinif="dyh-sira">
              <ListeSatiri sinif="dyh-siradaki dyh-bekliyor" ton="durusma" baslik={bekleyen.ne} alt={`${bekleyen.zaman} · ${bekleyen.dosya}`} href={`#dosyalar?k=${encodeURIComponent(bekleyen.dosya)}`} />
            </ListeKarti>
          ) : null}
          </div>
          <Serit ozet={ozet} mali={ozetleri} masraf={mali?.masraf != null} onSec={(id) => sec(id)} />
          <div className="dy-sekmeler">
            <Sekmeler etiket="Müvekkil sekmeleri" sekmeler={sekmeler} secili={acik} onSec={(id) => sec(id)} />
          </div>
          <div className="tab-body" role="tabpanel">
            {acik === "genel" ? <GenelSekmesi ozet={ozet} mali={mali} ozetleri={ozetleri} simdi={simdi} onSekme={(id) => sec(id)} /> : null}
            {acik === "dosyalar" ? <DosyalarSekmesi ozet={ozet} ekip={ekip} simdi={simdi} /> : null}
            {acik === "is" ? <IsSekmesi ozet={ozet} muvekkil={kayit} simdi={simdi} /> : null}
            {acik === "takvim" ? <TakvimSekmesi ozet={ozet} simdi={simdi} /> : null}
            {acik === "belgeler" ? <BelgelerSekmesi ozet={ozet} muvekkil={kayit} drive={m.drive ?? ""} simdi={simdi} /> : null}
            {acik === "mali" && mali ? <MaliSekmesi mali={mali} no={kayit} ad={m.ad ?? ""} donem={donem} onDonem={donemSec} yazabilir={yazabilir} bugun={gun} /> : null}
            {acik === "vekaletname" ? <VekaletSekmesi no={kayit} bugun={gun} /> : null}
            {acik === "bilgiler" ? <BilgilerSekmesi m={m} no={kayit} /> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
