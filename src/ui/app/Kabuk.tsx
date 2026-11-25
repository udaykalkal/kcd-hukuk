import { useEslesmemisCalisiyor } from "../ekranlar/ortak/eslesmemisCalisma";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Logo } from "./Logo";
import { bugun } from "../../cekirdek/tarih";
import { bellekDustu } from "../../servis/acik";
import { taslakDeposu, taslaklariTemizle } from "../ekranlar/belge/taslakDurum";
import { buroEkipGorunumu } from "../../oturum/ayarVeri";
import { ofisIzgara } from "../../oturum/ortak";
import { OturumSonuDialog } from "../ekranlar/baglan/Bekleyen";
import { KomutBildirimi } from "./KomutBildirimi";
import { sohbetDeposu } from "../ekranlar/belge/sohbetDurum";
import { taslaklariDinle, taslaklarOku } from "../ekranlar/belge/taslakDurum";
import type { AracDepo } from "../ds";
import { useOturum, useSorgu } from "../kancalar";
import { sayfaOrtami } from "../../servis/ortam";
import { Ayarlar } from "../ekranlar/ayarlar/Ayarlar";
import { anahtarVarMi, tercihKaydet, tercihYukle, type Tercih } from "../ekranlar/ayarlar/tercih";
import { GirisEkrani } from "./Giris";
<<<<<<< HEAD
import { EYLEM_IKONU, KAYIT_IKONU, YER_IKONU } from "../ikonHaritasi";
=======
import { AraPenceresi, type AraKomut } from "./AraPenceresi";
>>>>>>> main
import { Ikon, type IkonAd } from "./Ikon";
import { belgeOku, kayitOku, YER_ADI, yerOku, type Yer } from "./rota";
import { Sayfa } from "./Sayfalar";
import { YeniMenu } from "./YeniMenu";
import { YeniBaglam, type YeniBaglami } from "./yeniBaglam";
import { okunduMetni, profilGorunumu, ustCipler } from "./kabukDurum";

<<<<<<< HEAD
const MENU: { id: Exclude<Yer, "ayarlar">; ikon: IkonAd }[] = (["bugun", "dosyalar", "takvim", "belgeler", "mali", "hukuk", "asistan"] as const).map((id) => ({ id, ikon: YER_IKONU[id] }));

const TELEFON: { id: Exclude<Yer, "ayarlar" | "hukuk">; ikon: IkonAd }[] = (["bugun", "dosyalar", "takvim", "belgeler", "mali"] as const).map((id) => ({ id, ikon: YER_IKONU[id] }));
=======
const MENU: { id: Exclude<Yer, "ayarlar">; ikon: IkonAd }[] = [
  { id: "bugun", ikon: "sun" },
  { id: "dosyalar", ikon: "folder" },
  { id: "muvekkiller", ikon: "users" },
  { id: "takvim", ikon: "calendar" },
  { id: "belgeler", ikon: "file" },
  { id: "mali", ikon: "coins" },
  { id: "hukuk", ikon: "scale" },
  { id: "asistan", ikon: "spark" },
];

/** The phone's "Daha" sheet (U17): everything the bar has no room for. */
const DAHA: { id: Yer; ikon: IkonAd }[] = [
  { id: "muvekkiller", ikon: "users" },
  { id: "mali", ikon: "coins" },
  { id: "belgeler", ikon: "file" },
  { id: "hukuk", ikon: "scale" },
  { id: "asistan", ikon: "spark" },
  { id: "ayarlar", ikon: "user" },
];
>>>>>>> main

function rayOku(): boolean {
  try {
    return localStorage.getItem("kcd2:ray") === "dar";
  } catch {
    return false;
  }
}

export function Kabuk({ simdi }: { simdi: Date }) {
  const [yer, setYer] = useState<Yer>(() => yerOku(location.hash));
  const [adres, setAdres] = useState(() => location.hash);
  const [tercih, setTercih] = useState<Tercih>(() => tercihYukle());
  const [anahtarVar, setAnahtarVar] = useState(() => anahtarVarMi());
  // the last run of each Ayarlar tool, kept in memory for as long as this page is open
  const aracDepo = useRef<AracDepo>(new Map());
  const [dar, setDar] = useState(rayOku);
  const [ara, setAra] = useState(false);
  const [daha, setDaha] = useState(false);
  const [okunduAn, setOkunduAn] = useState<Date | null>(null);
  const oturum = useOturum();
  const okuma = useSorgu(ofisIzgara);
  const [yeni, setYeni] = useState(false);
  const [yeniKalem, setYeniKalem] = useState("");
  const [yeniBaglami, setYeniBaglami] = useState<YeniBaglami>({});
  const kisiOnce = useRef(tercih.kisi);

  // "Yeni" opened from a dosya or müvekkil page starts with that record chosen
  const kay = yer === "dosyalar" || yer === "muvekkiller" ? kayitOku(adres) : null;
  const rotaBaglami = useRef<YeniBaglami>({});
  rotaBaglami.current = kay ? (kay.tur === "dosya" ? { dosya: kay.no } : { muvekkil: kay.no }) : {};
  const yeniAc = useCallback((kalem = "", baglam?: YeniBaglami) => {
    setYeniKalem(kalem);
    setYeniBaglami(baglam ?? rotaBaglami.current);
    setYeni(true);
  }, []);
  const yeniErisimi = useMemo(() => ({ ac: yeniAc }), [yeniAc]);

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

  // this device's heartbeat sets how many requests it may make (MIMARI §10); a list that is only in memory warns on close (D-65)
  const { nabiz, kapat: oturumuKapat } = oturum.islem;
  useEffect(() => () => oturumuKapat(), [oturumuKapat]);
  useEffect(() => {
    if (oturum.asama !== "bagli") return;
    void nabiz();
    const saat = setInterval(() => void nabiz(), 60_000);
    return () => clearInterval(saat);
  }, [oturum.asama, nabiz]);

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
      // `n` opens Yeni, but never while the lawyer is typing or a layer is open (docs/spec/kabuk.md §4)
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

  function ray(daralt: boolean) {
    setDar(daralt);
    try {
      localStorage.setItem("kcd2:ray", daralt ? "dar" : "genis");
    } catch {
      /* this session only */
    }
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
      ...(["Dosya", "Müvekkil", "Tahsilat", "Masraf", "Duruşma"] as const).map((k) => ({ id: `yeni-${k}`, ad: `Yeni ${k.toLocaleLowerCase("tr")}`, ikon: "plus" as IkonAd, calistir: () => yeniAc(k) })),
      ...[...MENU, { id: "ayarlar" as const, ikon: "user" as IkonAd }].map((m) => ({ id: `git-${m.id}`, ad: YER_ADI[m.id], ikon: m.ikon, calistir: () => { location.hash = m.id; setYer(m.id); } })),
    ],
    [yeniAc],
  );
  const claude = sayfaOrtami() === "claude";
  // signed in at the host: the person is already known, so the old chooser ("Nasıl açalım?") is never shown
  if (!oturum.kimlikli && (tercih.giris === "sor" || (tercih.giris === "claude" && !claude))) {
    return <GirisEkrani tercih={tercih} claude={claude} onTercih={setTercih} onAnahtar={setAnahtarVar} />;
  }

  return (
    <YeniBaglam.Provider value={yeniErisimi}>
      <div className={dar ? "app rail-min" : "app"}>
        <nav className="rail" aria-label="Ana menü">
          <div className="rail-top">
            <span className="brand">
              <Logo boy={28} />
              <span className="brand-name">KCD Hukuk</span>
            </span>
            <button type="button" className="btn ghost icon sm rail-collapse" aria-label={dar ? "Menüyü genişlet" : "Menüyü daralt"} onClick={() => ray(!dar)}>
              <Ikon ad={dar ? "railExpand" : "railCollapse"} sm />
            </button>
          </div>
          <button type="button" className="rail-search" title="Ara veya komut (⌘K)" onClick={() => setAra(true)}>
            <Ikon ad="search" />
            <span className="lbl">Ara veya komut</span>
            <span className="kbd" aria-hidden="true">⌘K</span>
          </button>
          <div className="nav">
            {MENU.map((m) => (
              <Fragment key={m.id}>
                {m.id === "asistan" ? <div className="nav-gap" aria-hidden="true" /> : null}
                <a href={`#${m.id}`} aria-current={yer === m.id ? "page" : undefined} title={YER_ADI[m.id]} onClick={() => setYer(m.id)}>
                  <Ikon ad={m.ikon} />
                  <span className="lbl">{YER_ADI[m.id]}</span>
                </a>
              </Fragment>
            ))}
          </div>
          <div className="rail-bottom">
            <button type="button" className="profile" title={sakin && okunduAn ? okunduMetni(okunduAn) : "Profil ve ayarlar"} onClick={() => git("ayarlar")}>
              <span className="av-sync">
                <span className="av lg" aria-hidden="true">{profil.bas}</span>
                {sakin && okunduAn ? <i className="sync-dot" role="img" aria-label={okunduMetni(okunduAn)} title={okunduMetni(okunduAn)} /> : null}
              </span>
              <span className="who">
                <b>{profil.ad}</b>
                <span>{profil.ofis || "Ayarlar ve profil"}</span>
              </span>
            </button>
          </div>
        </nav>
        <div className="shell-main">
          <header className="topbar">
            <h1>{YER_ADI[yer]}</h1>
            <div className="tb-r">
              {cipler.map((c) => (
                <button key={c.metin} type="button" className={c.uyari ? "chip warn lg sync" : "chip lg sync"} onClick={() => git("ayarlar")}>
                  <Ikon ad={c.ikon} />
                  <span className="desk-txt">{c.metin}</span>
                </button>
              ))}
              <button type="button" className="btn primary yeni-dugme" aria-label="Yeni" onClick={() => yeniAc()}>
                <Ikon ad="plus" />
                <span className="yeni-yazi">Yeni</span>
              </button>
            </div>
          </header>
          <main className={yer === "asistan" ? "view fill" : "view"}>
            {yer === "ayarlar" ? (
              <Ayarlar tercih={tercih} anahtarVar={anahtarVar} claude={claude} tablolarOkundu={okuma !== null} onTercih={setTercih} onAnahtar={setAnahtarVar} aracDepo={aracDepo.current} />
            ) : (
              <Sayfa key={tercih.kisi} yer={yer} simdi={simdi} okuma={okuma} kayit={kayitOku(adres)} belge={belgeOku(adres)} giris={tercih.giris} />
            )}
          </main>
        </div>
      </div>
      <nav className="tabbar" aria-label="Sekmeler">
<<<<<<< HEAD
        <a href="#bugun" aria-current={yer === "bugun" ? "page" : undefined} onClick={() => setYer("bugun")}>
          <Ikon ad={YER_IKONU.bugun} />
          <span>Bugün</span>
        </a>
        <a href="#dosyalar" aria-current={yer === "dosyalar" ? "page" : undefined} onClick={() => setYer("dosyalar")}>
          <Ikon ad={YER_IKONU.dosyalar} />
          <span>Dosyalar</span>
        </a>
        <span className="fab-slot">
          <a href="#asistan" className="fab" aria-label="Asistan" aria-current={yer === "asistan" ? "page" : undefined} onClick={() => setYer("asistan")}>
            <Ikon ad={YER_IKONU.asistan} />
          </a>
=======
        <a href="#bugun" aria-current={yer === "bugun" ? "page" : undefined} onClick={() => { setYer("bugun"); setDaha(false); }}>
          <Ikon ad="sun" />
          <span>Bugün</span>
        </a>
        <a href="#dosyalar" aria-current={yer === "dosyalar" ? "page" : undefined} onClick={() => { setYer("dosyalar"); setDaha(false); }}>
          <Ikon ad="folder" />
          <span>Dosyalar</span>
        </a>
        <span className="fab-slot">
          <button type="button" className="fab" aria-label="Yeni" onClick={() => { setDaha(false); yeniAc(); }}>
            <Ikon ad="plus" />
          </button>
>>>>>>> main
        </span>
        <a href="#takvim" aria-current={yer === "takvim" ? "page" : undefined} onClick={() => { setYer("takvim"); setDaha(false); }}>
          <Ikon ad="calendar" />
          <span>Takvim</span>
        </a>
        <button type="button" className="tab-daha" aria-haspopup="dialog" aria-expanded={daha} aria-current={dahaYerde ? "page" : undefined} onClick={() => setDaha(!daha)}>
          <Ikon ad="more" />
          <span>Daha</span>
        </button>
      </nav>
<<<<<<< HEAD
      {ara ? (
        <div className="scrim" onClick={() => setAra(false)}>
          <div className="cmd" role="dialog" aria-label="Ara veya komut" onClick={(e) => e.stopPropagation()}>
            <div className="cmd-q">
              <Ikon ad="search" />
              <input className="input" autoFocus placeholder="Sayfa ara" aria-label="Sayfa ara" value={sorgu} onChange={(e) => setSorgu(e.target.value)} />
            </div>
            <div className="menu">
              <button type="button" className="mi" onClick={() => { setAra(false); yeniAc("Dosya"); }}>
                <Ikon ad={KAYIT_IKONU.klasor} />
                <span>Yeni dosya</span>
              </button>
              <button type="button" className="mi" onClick={() => { setAra(false); yeniAc("Müvekkil"); }}>
                <Ikon ad={EYLEM_IKONU.kisiEkle} />
                <span>Yeni müvekkil</span>
              </button>
              {bulunan.map((m) => (
                <button key={m.id} type="button" className="mi" onClick={() => git(m.id)}>
                  <Ikon ad={m.ikon} />
                  <span>{YER_ADI[m.id]}</span>
                </button>
              ))}
            </div>
=======
      {daha ? (
        <div className="scrim daha-ortu" onClick={() => setDaha(false)}>
          <div className="daha-sayfa" role="dialog" aria-label="Daha" onClick={(e) => e.stopPropagation()}>
            {DAHA.map((m) => (
              <a key={m.id} href={`#${m.id}`} className="mi" aria-current={yer === m.id ? "page" : undefined} onClick={() => { setYer(m.id); setDaha(false); }}>
                <Ikon ad={m.ikon} />
                <span>{YER_ADI[m.id]}</span>
              </a>
            ))}
>>>>>>> main
          </div>
        </div>
      ) : null}
      {ara ? <AraPenceresi simdi={simdi} komutlar={araKomutlari} onKapat={araKapat} /> : null}
      <OturumSonuDialog />
      <KomutBildirimi />
      <YeniMenu acik={yeni} baslangic={yeniKalem} baglam={yeniBaglami} simdi={simdi} onKapat={() => setYeni(false)} />
    </YeniBaglam.Provider>
  );
}
