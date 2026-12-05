import { createPortal } from "react-dom";
import { useSayfaBelirme } from "./sayfaBelirme";
import { odagiSinirla } from "../ds/pencereOdagi";
import { ozelRengiUygula } from "../gorunum/ozelRenk";
import { useEslesmemisCalisiyor } from "../ekranlar/ortak/eslesmemisCalisma";
import { EkranKilidi } from "./EkranKilidi";
import { cikisYapVeGit } from "../../oturum/cikisIstegi";
import { Fragment, Suspense, lazy, type CSSProperties, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Logo } from "./Logo";
import { bugun } from "../../cekirdek/tarih";
import { bellekDustu } from "../../servis/acik";
import { taslakDeposu, taslakKapisiKoy, taslakKisiKoy, taslaklariTemizle } from "../ekranlar/belge/taslakDurum";
import { buroEkipGorunumu } from "../../oturum/ayarVeri";
import { ofisFotografi } from "../../oturum/ortak";
import { izgaraGorunumu } from "../kancalar/izgaraGorunumu";
import { dosyaBul } from "../../alan/dosya/sorgular";
import { dosyaninMuvekkili } from "../ekranlar/ortak/KayitSecici";import { OturumSonuDialog } from "../ekranlar/baglan/Bekleyen";
import { KomutBildirimi } from "./KomutBildirimi";
import { sohbetDeposu } from "../ekranlar/belge/sohbetDurum";
import { taslaklariDinle, taslaklarOku } from "../ekranlar/belge/taslakDurum";
import { Ayirici, SayiRozeti, ToastSaglayici, useBolme, useRayInceIstegi, useYogunluk, type AracDepo } from "../ds";
import { useIctihatNabzi, useOturum, useSorgu } from "../kancalar";
import { Ayarlar } from "../ekranlar/ayarlar/Ayarlar";
import { tercihKaydet, tercihYukle, type Tercih } from "../ekranlar/ayarlar/tercih";
import { UlasilamadiEkrani } from "./Ulasilamadi";
import { SAHTE_YAPI } from "../../cekirdek/yapi";
import { AraPenceresi, type AraKomut } from "./AraPenceresi";
import { YER_IKONU } from "../ikonHaritasi";
import { Ikon, type IkonAd } from "./Ikon";
import { belgeOku, kayitOku, YER_ADI, yerOku, type Yer } from "./rota";
import { KisiAvatar } from "./KisiAvatar";
import { Sayfa } from "./Sayfalar";
import { KALEMLER, YeniMenu } from "./YeniMenu";
import { GirisBandi } from "./GirisBandi";
import { TaslakNotuBandi } from "./TaslakNotuBandi";
import { UstSerit, oranKarariAc, useBekleyenOneri } from "./UstSerit";
import { useDikkatSayisi } from "./dikkatSayisi";
import { YENI_ISARETI, YeniDugmesi } from "./YeniDugmesi";
import { OranKarari } from "../ekranlar/hukuk/OranKarari";
import { YeniBaglam, type YeniBaglami } from "./yeniBaglam";
import { okunduMetni, profilGorunumu, ustCipler } from "./kabukDurum";
import { BuroCipi, BuroSecici } from "../ekranlar/ortak/Buro";

const MENU: { id: Exclude<Yer, "ayarlar">; ikon: IkonAd }[] = (["bugun", "dosyalar", "muvekkiller", "takvim", "belgeler", "mali", "hukuk", "asistan"] as const).map((id) => ({ id, ikon: YER_IKONU[id] }));


/** The phone's "Daha" sheet (U17): everything the bar has no room for. */
const DAHA: { id: Yer; ikon: IkonAd }[] = (["muvekkiller", "mali", "belgeler", "hukuk", "asistan", "ayarlar"] as const).map((id) => ({ id, ikon: YER_IKONU[id] }));

const RAY_AYARI = { varsayilan: 224, min: 212, max: 280, seritBoy: 56 } as const;

/**
 * 20-DS-01: a page for looking at the result component before a screen uses it: the FAKE build only, opened with `?cetvel`.
 * `import.meta.env.MODE` is a build-time constant, so the published build holds neither this branch nor the page.
 */
const CetvelVitrini = import.meta.env.MODE === "sahte" ? lazy(() => import("../ds/CetvelVitrini")) : null;

/** 2.21-DS: the gallery of the shared parts, the FAKE build only, opened with `?galeri` (`&pencere` adds the real window). */
const GaleriVitrini = import.meta.env.MODE === "sahte" ? lazy(() => import("../ds/GaleriVitrini")) : null;

export function Kabuk({ simdi }: { simdi: Date }) {
  if (GaleriVitrini && new URLSearchParams(location.search).has("galeri")) {
    return (
      <Suspense fallback={null}>
        <GaleriVitrini />
      </Suspense>
    );
  }
  if (CetvelVitrini && new URLSearchParams(location.search).has("cetvel")) {
    return (
      <Suspense fallback={null}>
        <CetvelVitrini />
      </Suspense>
    );
  }
  return <KabukIc simdi={simdi} />;
}

function KabukIc({ simdi }: { simdi: Date }) {
  const [yer, setYer] = useState<Yer>(() => yerOku(location.hash));
  const [adres, setAdres] = useState(() => location.hash);
  const govdeRef = useRef<HTMLElement>(null);
  useSayfaBelirme(govdeRef, adres);
  const [tercih, setTercih] = useState<Tercih>(() => tercihYukle());
  // the last run of each Ayarlar tool, kept in memory for as long as this page is open
  const aracDepo = useRef<AracDepo>(new Map());
  const rayBolme = useBolme("ray", RAY_AYARI);
  // a page (the document editor) may ask for the icons-only menu (`useRayInce`); the lawyer's own choice returns when it closes
  // the hook is always called (a call after `||` is skipped while the menu is collapsed and breaks the hook order)
  const rayInce = useRayInceIstegi();
  const dar = rayBolme.kapali || rayInce;
  useYogunluk();
  const [ara, setAra] = useState(false);
  const dahaPanel = useRef<HTMLDivElement>(null);
  const [daha, setDaha] = useState(false);
  useEffect(() => {
    if (!daha) return;
    const once = document.activeElement;
    dahaPanel.current?.querySelector<HTMLElement>("a")?.focus();
    return () => { if (once instanceof HTMLElement && once.isConnected) once.focus(); };
  }, [daha]);
  const [okunduAn, setOkunduAn] = useState<Date | null>(null);
  const oturum = useOturum();
  // the lock signs out where there is a session to end (the hosted program)
  const cikisAdresi = oturum.cikisAdresi;
  const cikis = useMemo(() => (cikisAdresi ? () => void cikisYapVeGit(cikisAdresi, (x) => location.assign(x)) : null), [cikisAdresi]);
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const [yeni, setYeni] = useState(false);
  const [yeniKalem, setYeniKalem] = useState("");
  const [yeniBaglami, setYeniBaglami] = useState<YeniBaglami>({});
  const kisiOnce = useRef(tercih.kisi);

  // "Yeni" opened from a dosya or müvekkil page starts with that record chosen
  const kay = yer === "dosyalar" || yer === "muvekkiller" ? kayitOku(adres) : null;
  const rotaBaglami = useRef<YeniBaglami>({});
  // an open dosya brings its müvekkil too, so a form that asks for the client starts on it (context contract, R 8-A)
  const acikDosyaMuvekkili = kay?.tur === "dosya" ? dosyaninMuvekkili(dosyaBul(okuma, kay.no)?.satir) : "";
  rotaBaglami.current = kay ? (kay.tur === "dosya" ? { dosya: kay.no, ...(acikDosyaMuvekkili ? { muvekkil: acikDosyaMuvekkili } : {}) } : { muvekkil: kay.no }) : {};
  const menuBaglami = useRef<YeniBaglami | undefined>(undefined);
  const yeniAc = useCallback((kalem = "", baglam?: YeniBaglami) => {
    // no kind named: the lawyer chooses in the menu of the top right button, which then calls this with the kind
    if (kalem === "") {
      menuBaglami.current = baglam;
      // the visible one: the side menu's on a computer, the tab bar's ＋ on a phone
      document.querySelector<HTMLButtonElement>(`[${YENI_ISARETI}="${window.innerWidth <= 599 ? "fab" : "yan"}"]`)?.click();
      return;
    }
    setYeniKalem(kalem);
    setYeniBaglami(baglam ?? menuBaglami.current ?? rotaBaglami.current);
    menuBaglami.current = undefined;
    setYeni(true);
  }, []);
  const yeniErisimi = useMemo(() => ({ ac: yeniAc }), [yeniAc]);
  const dikkat = useDikkatSayisi(simdi);
  const oneriSayisi = useBekleyenOneri();

  // Chats and drafts live in memory on this computer; the session clears them on Çıkış, a change of person and after 30 days (B-31).
  const { cihazMetni, zamanKontrolu } = oturum.islem;
  useEffect(() => {
    const a = cihazMetni.kaydet(taslakDeposu);
    const b = cihazMetni.kaydet(sohbetDeposu);
    const saat = setInterval(() => zamanKontrolu(), 3_600_000);
    return () => {
      a();
      b();
      clearInterval(saat);
    };
  }, [cihazMetni, zamanKontrolu]);

  // the drafts belong to the person: the one at the keyboard gets their own back from this device (B-31, owner 26.11.2026)
  const eposta = oturum.profil?.eposta ?? "";
  const { taslakKapisi } = oturum.islem;
  useEffect(() => {
    taslakKisiKoy(eposta);
    // the case drafts follow the person (2.29): only where a server keeps them
    taslakKapisiKoy(eposta ? taslakKapisi() : null);
  }, [eposta, taslakKapisi]);

  // a list that is only in memory warns on close (D-65)
  const { kapat: oturumuKapat } = oturum.islem;
  useEffect(() => () => oturumuKapat(), [oturumuKapat]);

  // someone is working: the case-law machine is kept awake (it sleeps otherwise)
  useIctihatNabzi(oturum.asama === "bagli" && oturum.kimlikli);

  // an unsaved draft lives in memory only (MIMARI §8): reloading or closing the page asks first, as it does for the waiting list
  const taslaklar = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const kayitsizTaslak = taslaklar.some((t) => !t.gonderim && (!t.drive || Boolean(t.degisti)));
  useEffect(() => {
    if (!kayitsizTaslak) return;
    const uyar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", uyar);
    return () => window.removeEventListener("beforeunload", uyar);
  }, [kayitsizTaslak]);

  // a long tie of the Eşleşmemiş window goes on after the window is closed; closing the tab in the middle would leave it half done
  const eslesmemisCalisiyor = useEslesmemisCalisiyor();
  useEffect(() => {
    if (!eslesmemisCalisiyor) return;
    const uyar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", uyar);
    return () => window.removeEventListener("beforeunload", uyar);
  }, [eslesmemisCalisiyor]);

  useEffect(() => {
    if (oturum.bekleyen.length === 0 || oturum.bekleyenKalici) return;
    const uyar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", uyar);
    return () => window.removeEventListener("beforeunload", uyar);
  }, [oturum.bekleyen.length, oturum.bekleyenKalici]);

  useEffect(() => {
    const dinle = () => { setYer(yerOku(location.hash)); setAdres(location.hash); };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, []);

  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAra(true);
      }
      if (e.key === "Escape") { setAra(false); setYeni(false); setDaha(false); }
      // `n` opens Yeni, but never while the lawyer is typing or a layer is open
      const yazarken = e.target instanceof HTMLElement && (["input", "textarea", "select"].includes(e.target.tagName.toLowerCase()) || e.target.isContentEditable);
      if (e.key === "n" && !e.metaKey && !e.ctrlKey && !e.altKey && !yazarken && !document.querySelector(".scrim")) {
        yeniAc();
      }
    };
    window.addEventListener("keydown", tus);
    return () => window.removeEventListener("keydown", tus);
  }, [yeniAc]);

  useEffect(() => {
    const iso = bugun(simdi);
    let son = "";
    try {
      son = localStorage.getItem("kcd2:bellekGun") ?? "";
    } catch {
      son = "";
    }
    if (bellekDustu(son, iso)) taslaklariTemizle();
    try {
      localStorage.setItem("kcd2:bellekGun", iso);
    } catch {
      /* this session only */
    }
  }, [simdi]);

  useEffect(() => {
    if (kisiOnce.current === tercih.kisi) return;
    kisiOnce.current = tercih.kisi;
    taslaklariTemizle();
  }, [tercih.kisi]);

  useEffect(() => {
    const kok = document.documentElement;
    if (tercih.tema === "acik") kok.dataset.theme = "light";
    else if (tercih.tema === "koyu") kok.dataset.theme = "dark";
    else delete kok.dataset.theme;
    if (tercih.ozelRenk || tercih.palet === "klasik") delete kok.dataset.palet;
    else kok.dataset.palet = tercih.palet;
    ozelRengiUygula(kok, tercih.ozelRenk);
    tercihKaydet(tercih);
  }, [tercih]);

  // the quiet dot by the profile says when the tables were last read
  useEffect(() => {
    if (okuma) setOkunduAn(new Date());
  }, [okuma]);

  function git(sonraki: Yer) {
    location.hash = sonraki;
    setYer(sonraki);
    setAra(false);
  }

  const cipler = ustCipler({ asama: oturum.asama, okundu: okuma !== null, ilerleme: oturum.ilerleme, bekleyen: oturum.bekleyen, cihaz: oturum.cihaz, simdi: Date.now() });
  const ekipBilgisi = oturum.magaza ? buroEkipGorunumu(oturum.magaza) : { ekip: [], burolar: [] };
  const profil = profilGorunumu({ kisa: oturum.profil?.kisa ?? "", ekip: ekipBilgisi.ekip, burolar: ekipBilgisi.burolar, tercihKisi: tercih.kisi });
  const sakin = cipler.length === 0 && okunduAn !== null;
  const dahaYerde = DAHA.some((m) => m.id === yer);
  // the commands of ⌘K: what can be added, then the pages
  const araKapat = useCallback(() => setAra(false), []);
  const araKomutlari = useMemo<AraKomut[]>(
    () => [
      // the same list as the Yeni window, so the two cannot drift apart
      ...KALEMLER.map((k) => ({ id: `yeni-${k.ad}`, ad: `Yeni ${k.ad.toLocaleLowerCase("tr")}`, ikon: k.ikon, calistir: () => yeniAc(k.ad) })),
      ...[...MENU, { id: "ayarlar" as const, ikon: YER_IKONU.ayarlar }].map((m) => ({ id: `git-${m.id}`, ad: YER_ADI[m.id], ikon: m.ikon, calistir: () => { location.hash = m.id; setYer(m.id); } })),
    ],
    [yeniAc],
  );
  // the published page knows the person from the Google sign-in; without that there is no other way in
  if (!oturum.kimlikli && !SAHTE_YAPI) return <UlasilamadiEkrani />;

  return (
    <YeniBaglam.Provider value={yeniErisimi}>
      <ToastSaglayici>
      <div className={dar ? "app rail-min" : "app"} style={{ "--rail-w": `${rayBolme.durum.deger}px` } as CSSProperties}>
        <nav className="rail" aria-label="Ana menü">
          <div className="rail-top">
            <span className="brand">
              <Logo boy={28} />
              <span className="brand-yazi">
                <span className="brand-name">KCD Hukuk</span>
                {/* with two or more büros: which one is shown, as the line under the office's name */}
                <BuroSecici />
              </span>
            </span>
            <button type="button" className="btn ghost icon sm rail-collapse" aria-label={dar ? "Menüyü genişlet" : "Menüyü daralt"} onClick={rayBolme.degistir}>
              <Ikon ad={dar ? "railExpand" : "railCollapse"} sm />
            </button>
          </div>
          <div className="rail-arac">
            <button type="button" className="rail-search" title="Ara veya komut (⌘K)" onClick={() => setAra(true)}>
              <Ikon ad="search" />
              <span className="lbl">Ara{" "}<span className="sr-only">veya komut</span></span>
              <span className="kbd" aria-hidden="true">⌘K</span>
            </button>
            <div className="rail-yeni"><YeniDugmesi yer={yer} muvekkilIcin={kay?.tur === "muvekkil"} onSec={(k, bu) => (bu && kay ? yeniAc(k, { on: { muvekkil: kay.no } }) : yeniAc(k))} /></div>
          </div>
          <div className="nav">
            {MENU.map((m) => {
              // a count only where something waits for this person: Bugün (Dikkat bekleyenler), Hukuk (rate proposals, administrator)
              const sayi = m.id === "bugun" ? dikkat : m.id === "hukuk" ? oneriSayisi : 0;
              return (
                <Fragment key={m.id}>
                  {m.id === "asistan" ? <div className="nav-gap" aria-hidden="true" /> : null}
                  <div className="nav-oge">
                    <a href={`#${m.id}`} aria-current={yer === m.id ? "page" : undefined} title={YER_ADI[m.id]} aria-label={YER_ADI[m.id]} onClick={() => setYer(m.id)}>
                      <Ikon ad={m.ikon} />
                      <span className="lbl">{YER_ADI[m.id]}</span>
                    </a>
                    {sayi > 0 ? (
                      m.id === "hukuk" ? (
                        <button type="button" className="nav-sayi" aria-label={`${sayi} resmî oran önerisi: incele`} title="Resmî oran önerilerini incele" onClick={oranKarariAc}><SayiRozeti n={sayi} /></button>
                      ) : (
                        <span className="nav-sayi" role="img" aria-label={`${sayi} dikkat bekleyen`}><SayiRozeti n={sayi} /></span>
                      )
                    ) : null}
                  </div>
                </Fragment>
              );
            })}
          </div>
          <div className="rail-bottom">
            <button type="button" className="profile" title={sakin && okunduAn ? okunduMetni(okunduAn) : "Profil ve ayarlar"} onClick={() => git("ayarlar")}>
              <span className="av-sync">
                {oturum.profil?.kisa || tercih.kisi ? <KisiAvatar kisi={oturum.profil?.kisa || tercih.kisi} boyut="md" /> : <span className="av lg" aria-hidden="true">{profil.bas}</span>}
                {sakin && okunduAn ? <i className="sync-dot" role="img" aria-label={okunduMetni(okunduAn)} title={okunduMetni(okunduAn)} /> : null}
              </span>
              <span className="who">
                <b>{profil.ad}</b>
                <span>{profil.ofis || "Ayarlar ve profil"}</span>
              </span>
            </button>
          </div>
        </nav>
        <Ayirici bolme={rayBolme} etiket="Menü genişliği" yon="sol" />
        <div className="shell-main">
          <header className="topbar">
            <div className="tb-r">
              <BuroCipi />
              {cipler.map((c) => (
                <button key={c.metin} type="button" className={c.uyari ? "chip warn lg sync" : "chip lg sync"} onClick={() => git("ayarlar")}>
                  <Ikon ad={c.ikon} />
                  <span className="desk-txt">{c.metin}</span>
                </button>
              ))}
            </div>
          </header>
          <GirisBandi />
          <TaslakNotuBandi />
          {/* the sheet is drawn on the page itself, not inside the bar: an ancestor that scrolls or filters must never become the box a fixed window is measured against */}
          <UstSerit oranKarari={(k) => (k.acik ? createPortal(<OranKarari acik={k.acik} kapat={k.kapat} />, document.body) : null)} />
          <main ref={govdeRef} className={yer === "asistan" ? "view fill" : "view"}>
            {yer === "ayarlar" ? (
              <Ayarlar tercih={tercih} onTercih={setTercih} aracDepo={aracDepo.current} />
            ) : (
              <Sayfa key={tercih.kisi} yer={yer} simdi={simdi} okuma={okuma} kayit={kayitOku(adres)} belge={belgeOku(adres)} />
            )}
          </main>
        </div>
      </div>
      <nav className="tabbar" aria-label="Sekmeler">
        <a href="#bugun" aria-current={yer === "bugun" ? "page" : undefined} onClick={() => { setYer("bugun"); setDaha(false); }}>
          <Ikon ad={YER_IKONU.bugun} />
          <span>Bugün</span>
        </a>
        <a href="#dosyalar" aria-current={yer === "dosyalar" ? "page" : undefined} onClick={() => { setYer("dosyalar"); setDaha(false); }}>
          <Ikon ad={YER_IKONU.dosyalar} />
          <span>Dosyalar</span>
        </a>
        <span className="fab-slot">
          <YeniDugmesi tur="fab" yer={yer} muvekkilIcin={kay?.tur === "muvekkil"} onSec={(k, bu) => (bu && kay ? yeniAc(k, { on: { muvekkil: kay.no } }) : yeniAc(k))} />
        </span>
        <a href="#takvim" aria-current={yer === "takvim" ? "page" : undefined} onClick={() => { setYer("takvim"); setDaha(false); }}>
          <Ikon ad={YER_IKONU.takvim} />
          <span>Takvim</span>
        </a>
        <button type="button" className="tab-daha" aria-haspopup="dialog" aria-expanded={daha} aria-current={dahaYerde ? "page" : undefined} onClick={() => setDaha(!daha)}>
          <Ikon ad="more" />
          <span>Daha</span>
        </button>
      </nav>
      {daha ? (
        <div className="scrim daha-ortu" onClick={() => setDaha(false)}>
          <div className="daha-sayfa" ref={dahaPanel} onKeyDown={e => odagiSinirla(e.nativeEvent, e.currentTarget)} role="dialog" aria-modal="true" aria-label="Daha" onClick={(e) => e.stopPropagation()}>
            <BuroSecici />
            {DAHA.map((m) => (
              <a key={m.id} href={`#${m.id}`} className="mi" aria-current={yer === m.id ? "page" : undefined} onClick={() => { setYer(m.id); setDaha(false); }}>
                <Ikon ad={m.ikon} />
                <span>{YER_ADI[m.id]}</span>
              </a>
            ))}
          </div>
        </div>
      ) : null}
      {ara ? <AraPenceresi simdi={simdi} komutlar={araKomutlari} onKapat={araKapat} /> : null}
      <OturumSonuDialog />
      {cikis ? <EkranKilidi cik={cikis} /> : null}
      <KomutBildirimi />
      <YeniMenu acik={yeni} baslangic={yeniKalem} baglam={yeniBaglami} simdi={simdi} onKapat={() => setYeni(false)} />
      </ToastSaglayici>
    </YeniBaglam.Provider>
  );
}
