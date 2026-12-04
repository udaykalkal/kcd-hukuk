import { EYLEM_IKONU } from "../../ikonHaritasi";
import { DurusmaHazirligi } from "./DurusmaHazirligi";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { birlesmisDosyaBul, dosyaBul, dosyaGecmisi, kapandiMi, durusmaDosya, durusmaSatirlari, durusmaSonra, muvekkilSatirlari, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { gecmisDurusmaVarMi, gercekAsama } from "../../../alan/dosya/sorguAsama";
import { SECILIR_DURUMLAR } from "../../../alan/dosya/sorguSecim";
import { dosyaEmsalMetni } from "../../../alan/belge/sorgular";
import { dosyaGorevleri, dosyaNotlari, sureNolulari } from "../../../alan/kayit/sorgular";
import { dosyaOzeti } from "../../../alan/kayit/sorguOzet";
import { zamanIso } from "../../../alan/takvim/sorgular";
import { bugun, gunMetni } from "../../../cekirdek/tarih";
import { sureGorunum } from "../../../servis/sureGorunum";
import { Bolum, Pencere, Sekmeler, useYanKontrol, YanPanel } from "../../ds";
import { SonucFormu } from "../takvim/DurusmaFormlari";
import { akilliEylem, type AkilliEylem } from "./akilliEylem";
import { AsistanKonusma, type AcikTaslak } from "../asistan/AsistanKonusma";
import { SohbetGecmisi } from "../asistan/SohbetGecmisi";
import { YeniKonusmaDugmesi } from "../asistan/YeniKonusmaDugmesi";
import { dosyaSohbetiniTazele } from "../belge/sohbetDurum";
import { sureAdiTemizle } from "../asistan/yanitYeri";
import { BelgePencere } from "../belge/BelgePencere";
import type { BelgeIstemi } from "../belge/belgeSekmeler";
import { agentDosyasi, kagitDosyasi } from "../belge/kagitDosya";
import { sahteIctihatKur } from "../belge/sahteIctihat";
import { bosTaslakAc, taslakBul, taslakMetinden, taslaklariDinle, taslaklarDosya, taslaklarOku } from "../belge/taslakDurum";
import { belgeIste, belgeIstegiDinle, bekleyenBelge } from "../asistan/belgeIstegi";
import { useKomut, useOturum, useSorgu, useYonetici } from "../../kancalar";
import { ofisFotografi } from "../../../oturum/ortak";
import { bilgiBolumleri } from "./bilgiBolumleri";
import { KayitSatiri } from "./KayitSatiri";
import { AsamaYeri, DosyaBasligi, type DosyaBasligiGirdi } from "./DosyaBasligi";
import { DosyaBilgiler } from "./DosyaBilgiler";
import { DosyaDuzenle } from "./DosyaDuzenle";
import { DosyaDuzenleSayfasi } from "./DosyaDuzenleSayfasi";
import { DurumPenceresi } from "./DurumPenceresi";
import { DosyaGecmis } from "./DosyaGecmis";
import { DosyaMali } from "./DosyaMali";
import { BorcluOdemeleri } from "./BorcluOdemeleri";
import { duzNotlar } from "./notSuzgeci";
import { DriveListesi } from "./DriveListesi";
import { IsBlok, KAPALI_DURUM } from "./IsBlok";
import { DosyaBirlestir } from "./DosyaBirlestir";
import { NedenFormu } from "./NedenFormu";
import { OzetSekmesi } from "./OzetSekmesi";
import { DOSYA_SEKMELERI, sekmeOku, sekmeYaz } from "../../app/sekmeAdresi";
import { siradakiler } from "./siradaki";
import { sureTablosu } from "./SureBlok";
import { alindi } from "../../../oturum/kayitSonucu";
import { muvekkilMalisi } from "../../../oturum/maliVeri";
import { kapanisParasi } from "./kapanisParasi";
import { kurusMetni } from "../mali/maliDurum";
import { DosyaCikti } from "./DosyaCikti";
import { devamYollari } from "./devam";
import { hesapAdresi, hesapSecenekleri } from "./hesapSecenekleri";
import { MuvekkilRaporu } from "./MuvekkilRaporu";
import { raporTaslagi } from "./raporTaslagi";
import { turKur } from "../../../alan/asistan/sorgular";
import { yanitRolu } from "../asistan/yanitRolu";
import { asistanIste } from "../../../servis/asistanIste";
import { hataMetni } from "../../../cekirdek/hata";
import { buroEkipGorunumu } from "../../../oturum/ayarVeri";
import { AsamaGorevleri } from "./AsamaGorevleri";
import { useYeni } from "../../app/yeniBaglam";

type Sekme = "hazirlik" | "ozet" | "belgeler" | "is" | "mali" | "gecmis" | "bilgiler";

function hucre(satir: Record<string, string>, alan: string): string {
  return satir[alan] ?? "";
}

export function DosyaSayfa({ no, okuma, simdi }: { no: string; okuma: OfisIzgara | null; simdi: Date }) {
  const bulunan = dosyaBul(okuma, no);
  const foto = useSorgu(ofisFotografi);
  const [sekme, setSekmeIc] = useState<Sekme>(() => (sekmeOku(location.hash, DOSYA_SEKMELERI) as Sekme | null) ?? "ozet");
  // the open tab is part of the address (`#dosyalar?k=D-0001&s=is`)
  const setSekme = (s: Sekme) => {
    setSekmeIc(s);
    sekmeYaz(DOSYA_SEKMELERI, s);
  };
  // an address that arrives while the file is open (back button, a pasted link) changes the tab too
  useEffect(() => {
    const dinle = () => {
      if (!location.hash.startsWith("#dosyalar") || new URLSearchParams(location.hash.split("?")[1] ?? "").get("k") !== no) return;
      setSekmeIc((sekmeOku(location.hash, DOSYA_SEKMELERI) as Sekme | null) ?? "ozet");
    };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, [no]);
  // One conversation (2.24): it lives in the right panel and moves into the draft's window while that is open full page,
  // so what was typed, attached or is being answered goes with it and comes back.
  const [konusmaKutusu] = useState(() => Object.assign(document.createElement("div"), { className: "ag-yuva" }));
  const [panelYeri, setPanelYeri] = useState<HTMLDivElement | null>(null);
  const [kagitYeri, setKagitYeri] = useState<HTMLDivElement | null>(null);
  const [kagitIstemi, setKagitIstemi] = useState<BelgeIstemi | undefined>(undefined);
  const konusmaYeri = kagitYeri ?? panelYeri;
  useLayoutEffect(() => { if (konusmaYeri && konusmaKutusu.parentElement !== konusmaYeri) konusmaYeri.appendChild(konusmaKutusu); }, [konusmaYeri, konusmaKutusu]);
  const [form, setForm] = useState<"kapat" | "ac" | null>(null);
  const [cikti, setCikti] = useState(false);
  const [borcluForm, setBorcluForm] = useState(false);
  const [rapor, setRapor] = useState(false);
  const yeniKayit = useYeni();
  const [birlestirFormu, setBirlestirFormu] = useState(false);
  const [duzenleFormu, setDuzenleFormu] = useState(false);
  const [sayfaFormu, setSayfaFormu] = useState(false);
  const [kaldirFormu, setKaldirFormu] = useState(false);
  const [durumFormu, setDurumFormu] = useState<{ asama?: string } | null>(null);
  // "Duruşma sonucu gir" of the primary button: the result window of the hearing that waits
  const [sonucKayit, setSonucKayit] = useState("");
  const o = useOturum();
  const komut = useKomut();
  // opening a file (or coming back to it) starts a fresh, empty Asistan conversation; the earlier ones stay under "Geçmiş"
  useLayoutEffect(() => { dosyaSohbetiniTazele(no); }, [no]);
  // the panel on the right: one header button shows and hides it (beside the page, or as a sheet on a narrow window)
  const yan = useYanKontrol("dosya-yan");
  const yonetici = useYonetici();
  const [editorAcik,setEditorAcik]=useState(false);
  const editorDugmesi=useRef<HTMLButtonElement>(null);
  const [taslakId, setTaslakId] = useState<string | null>(null);
  // "Belge" pressed for this file (here or anywhere else): its Asistan comes up and asks "Şablonsuz" or "Şablonla"
  useEffect(() => {
    const ac = () => { if (bekleyenBelge(no)) { setEditorAcik(false); yan.ac(); } };
    ac();
    return belgeIstegiDinle(ac);
    // `yan` is the same control for the life of the page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [no]);
  const [taslakKol, setTaslakKol] = useState<AcikTaslak | null>(null);
  // the fake build has no case-law server: its own made-up one stands in (the published page never builds it)
  const sahteIctihat = useMemo(() => (import.meta.env.MODE === "sahte" ? sahteIctihatKur() : undefined), []);
  const taslaklar = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const birlesmis = bulunan ? null : birlesmisDosyaBul(okuma, no);
  if (birlesmis) {
    return (
      <div className="page">
        <div className="empty kartta">
          <h3>{no} birleştirildi</h3>
          <p>{birlesmis.hedef ? <>Bu dosya <a href={`#dosyalar?k=${encodeURIComponent(birlesmis.hedef)}`}>{birlesmis.hedef}</a> ile birleştirildi.</> : "Bu dosya başka bir dosyayla birleştirildi."} Duruşmalar, işler ve mali kayıtlar orada görünür.</p>
          <a className="btn" href="#dosyalar">Dosyalara dön</a>
        </div>
      </div>
    );
  }
  if (!bulunan) {
    return (
      <div className="page">
        <div className="empty kartta">
          <h3>Kayıt bulunamadı</h3>
          <p>Bu kayıt no okunan kayıtlarda yok.</p>
          <a className="btn" href="#dosyalar">Dosyalara dön</a>
        </div>
      </div>
    );
  }
  const { tur, satir } = bulunan;
  const kayit = hucre(satir, "kayit");
  const yazabilir = o.magaza !== null && o.profil !== null;
  const kapali = kapandiMi(hucre(satir, "durum"));
  const asama = hucre(satir, "asama");
  const konu = hucre(satir, "konu") || kayit;
  const muvekkil = muvekkilSatirlari(okuma?.muvekkiller, okuma?.emekli).find((m) => m.ad === hucre(satir, "muvekkil"));
  const sureli = hucre(satir, "sureli");
  const gun = bugun(simdi);
  const tumDurusmalar = durusmaDosya(durusmaSatirlari(okuma?.durusmalar, okuma?.emekli), kayit);
  const durusmalar = durusmaSonra(tumDurusmalar, gun);
  const sureler = sureTablosu(okuma);
  const devamlar = devamYollari(tur, satir, muvekkil?.kayit ?? hucre(satir, "muvekkilNo"));
  const sira = siradakiler(durusmalar, tur === "icra" ? "" : hucre(satir, "sonraki"), sureNolulari(sureGorunum(sureler, kayit, gun, sureli, null, tur).acik, sureler, kayit), zamanIso(simdi));
  // a hearing whose hour has passed waits for its result; the next thing is the first one that is still ahead
  const bekleyen = sira.find((r) => r.bekliyor);
  const ilk = sira.find((r) => !r.bekliyor);
  const kagit = kagitDosyasi(tur, satir);
  // the one filled button of the page, chosen by fixed rules from what the file holds
  const akilli = akilliEylem({
    tur,
    durum: hucre(satir, "durum"),
    asama: gercekAsama(tur, { durum: hucre(satir, "durum"), asama, gecmisDurusma: gecmisDurusmaVarMi(tumDurusmalar, gun) }),
    sonTutanak: hucre(satir, "sonTutanak"),
    bekleyen: bekleyen ? { kayit: bekleyen.kayit } : undefined,
    durusmaGunu: ilk?.tur === "durusma" ? ilk.gun : null,
  });
  /** A new paper is asked of the Asistan; without one on this session a blank page opens. */
  function belgeBaslat() {
    if (!panelVar || !o.modelli) { editoruAc(bosTaslakAc(kayit, o.profil?.kisa ?? "oturum", simdi).id); return; }
    belgeIste({ dosyaNo: kayit });
  }
  function akilliAc(e: AkilliEylem) {
    if (e.tur === "sonuc") setSonucKayit(e.kayit);
    else if (e.tur === "hazirlik") setSekme("hazirlik");
    else if (e.tur === "devam") { const y = devamlar[0]; if (y) yeniKayit.ac("Dosya", { on: y.on }); }
  }
  // a blank page is held in memory until the first typed character: only `taslakBul` finds it
  const taslak = taslaklar.find((t) => t.id === taslakId && t.dosyaNo===kayit) ?? (taslakId ? [taslakBul(taslakId)].find((t) => t?.dosyaNo === kayit) : undefined);
  const yazilanlar = taslaklarDosya(kayit);
  const drive = hucre(satir, "drive");
  const durum = hucre(satir, "durum");
  const acikIs = dosyaGorevleri(okuma?.gorevler, kayit, okuma?.emekli).filter((g) => !KAPALI_DURUM.test(g.durum.trim().toLocaleLowerCase("tr"))).length;
  // the file's notes as the Agent is given them (oldest first, each with its type; saved calculations are left out at the hand-over)
  const asistanNot = dosyaNotlari(okuma?.notlar, kayit, okuma?.emekli).map((n) => ({ metin: n.metin, tur: n.tur ?? "" }));
  // what "Emsal bul" of the Asistan reads when no draft is open: the dosya's fields, its saved Dava özeti and its latest notes
  const emsalOkuma = {
    metin: dosyaEmsalMetni({
      alanlar: [["Dosya türü", tur], ["Konu", hucre(satir, "konu")], ["Mahkeme", hucre(satir, "merci")], ["Aşama", asama], ["Durum", durum]],
      ozet: dosyaOzeti(okuma?.ozetler, kayit, okuma?.emekli)?.metin ?? "",
      notlar: duzNotlar(dosyaNotlari(okuma?.notlar, kayit, okuma?.emekli)).map((n) => n.metin),
    }),
    adlar: [hucre(satir, "muvekkil"), hucre(satir, "karsi")].filter(Boolean),
  };
  // what the Asistan suggests in an empty conversation: a hearing within days, the nearest open deadline
  const durusmaGun = sira.filter((r) => r.tur === "durusma" && !r.bekliyor).map((r) => r.gun).sort((a, b) => a - b)[0] ?? null;
  // the real date or time that goes beside the first task of the assistant's list ("bugün 14:45", "son gün 10.12.2026")
  const durusmaZamani = sira.find((r) => r.tur === "durusma" && !r.bekliyor)?.zaman ?? "";
  const sureSatiri = sira.find((r) => r.tur === "sure");
  const sureSonGun = sureSatiri?.zaman ?? "";
  const sureAdi = sureAdiTemizle(sira.find((r) => r.tur === "sure")?.ne ?? "") || null;
  const acikSure = sureNolulari(sureGorunum(sureler, kayit, gun, sureli, null, tur).acik, sureler, kayit).length;
  const kalanlar = [durusmalar.length ? `${durusmalar.length} gelecek duruşma` : "", acikSure ? `${acikSure} açık süre` : "", acikIs ? `${acikIs} açık görev` : ""].filter(Boolean);
  // the money is read only while the closing window is open
  const muvNo = muvekkil?.kayit ?? hucre(satir, "muvekkilNo");
  if (form === "kapat" && o.magaza && muvNo) kalanlar.push(...kapanisParasi(muvekkilMalisi(o.magaza, muvNo, gun), kayit));
  // what closes and what stays, in the words of onay.png: the open items are named by their real counts
  const kapanisKonusu = { ikon: EYLEM_IKONU.arsivle, ton: "red" as const, ad: hucre(satir, "muvekkil") && hucre(satir, "karsi") ? `${hucre(satir, "muvekkil")} / ${hucre(satir, "karsi")}` : (hucre(satir, "muvekkil") || konu), alt: [hucre(satir, "merci"), hucre(satir, "esas")].filter(Boolean).join(" · ") };
  const kapanisKapanir = `Dosya açık listelerden çıkar${kalanlar.length ? `; ${kalanlar.join(", ")} kapanmadan kalır` : ""}.`;
  const sekmeler = [
    { id: "ozet", ad: "Özet" },
    ...(tur==="dava"?[{id:"hazirlik",ad:"Hazırlık"}]:[]),
    { id: "belgeler", ad: "Belgeler" },
    { id: "is", ad: "İş", sayi: acikIs },
    { id: "mali", ad: "Mali" },
    { id: "gecmis", ad: "Geçmiş" },
    { id: "bilgiler", ad: "Bilgiler" },
  ];

  // with no model only a yönetici sees the panel (it points at the setting); everyone else has no assistant to show, unless a draft is open
  const panelVar = o.modelli || yonetici || taslak !== undefined;

  function editoruAc(id:string){
    setTaslakId(id);
    setKagitIstemi(undefined);
    setEditorAcik(true);
  }
  function dosyayaDon(){
    setEditorAcik(false);
    setKagitIstemi(undefined);
    requestAnimationFrame(()=>editorDugmesi.current?.focus());
  }
  const editorde = editorAcik && taslak !== undefined;

  const editoreGit=(<button type="button" className="btn ghost" aria-label="Belge düzenleyicisini aç" title={taslak?.ad ?? "Bu dosyada yeni belge aç"} ref={editorDugmesi} onClick={()=>{
            if(taslak)editoruAc(taslak.id);
            else editoruAc(bosTaslakAc(kayit, o.profil?.kisa ?? "oturum", simdi).id);
          }}>Düzenleyiciyi aç</button>);
  const baslikGirdisi: DosyaBasligiGirdi = {
                tur,
                satir,
                kayit,
                muvekkilNo: muvekkil?.kayit ?? "",
                bekleyen,
                ilk,
                asama: { gecerli: gercekAsama(tur, { durum, asama, gecmisDurusma: gecmisDurusmaVarMi(tumDurusmalar, gun) }), girilmis: asama.trim() !== "" },
                kapali,
                yazabilir,
                simdi,
                onKapatAc: () => setForm(kapali ? "ac" : "kapat"),
                onDuzenle: () => setSayfaFormu(true),
                onBilgiDuzenle: () => setDuzenleFormu(true),
                onBirlestir: () => setBirlestirFormu(true),
                onKaldir: () => setKaldirFormu(true),
                onYazdir: () => setCikti(true),
                onRapor: () => setRapor(true),
                hesaplar: hesapSecenekleri(tur, { konu: hucre(satir, "konu") }).map((h) => ({ ...h, adres: hesapAdresi(h.id, kayit) })),
                devamYollari: devamlar.map((y) => y.etiket),
                onDevam: (i: number) => { const y = devamlar[i]; if (y) yeniKayit.ac("Dosya", { on: y.on }); },
                ozette: sekme === "ozet",
                yan: panelVar ? yan : undefined,
                onYeniBelge: belgeBaslat,
                ...(tur === "icra" ? { onBorcluOdemesi: () => { setSekme("mali"); setBorcluForm(true); } } : {}),
                akilli,
                onAkilli: akilliAc,
              };
  return (<>
    {editorAcik && taslak && <div className="page belge-page dosya-editor">
      <nav aria-label="Belge konumu" className="dosya-editor-yol"><button type="button" autoFocus className="btn ghost" onClick={dosyayaDon}>‹ Dosyaya dön</button></nav>
      <BelgePencere key={taslak.id} taslak={taslak} mode="page" simdi={gun} kim={o.profil?.kisa ?? "oturum"} dosya={agentDosyasi(kagit)} dosyadayiz agent={{simdi,dosya:{kayitNo:kayit,baslik:konu,klasor:drive,notlar:asistanNot},sayfaninki:{yer:setKagitYeri,istem:setKagitIstemi}}} onKol={setTaslakKol} onKapat={dosyayaDon} onTaslakAc={editoruAc} {...(sahteIctihat?{ictihat:sahteIctihat}:{})}/>
    </div>}
    <div className="split dosya-split" hidden={editorAcik && !!taslak}>
      {form ? (
        <NedenFormu
          baslik={form === "kapat" ? "Dosyayı kapat" : "Dosyayı yeniden aç"}
          dugme={form === "kapat" ? "Dosyayı kapat" : "Yeniden aç"}
          {...(form === "kapat" ? { tehlike: true } : {})}
          // nothing is left behind unseen when a file closes (plan D8): the window names the file and says what closes and what stays
          {...(form === "kapat" ? { konu: kapanisKonusu, kapanirKalir: { kapanir: kapanisKapanir, kalir: "Belgeler, mali kayıtlar ve geçmiş silinmez. Yeniden açabilirsiniz." } } : {})}
          mesgul={komut.calisiyor}
          {...(form === "kapat" || SECILIR_DURUMLAR[tur].length < 2 ? {} : { secim: { etiket: "Hangi durumla açılsın", secenekler: [...SECILIR_DURUMLAR[tur]] } })}
          onGonder={async (neden, durum) => {
            const y = await (form === "kapat" ? komut.calistir("dosyaKapat", { dosya: kayit, neden }) : komut.calistir("dosyaYenidenAc", { dosya: kayit, neden, ...(durum ? { durum } : {}) }));
            return alindi(y);
          }}
          onKapat={() => setForm(null)}
        />
      ) : null}
      {rapor && o.magaza ? (() => {
        const { ekip } = buroEkipGorunumu(o.magaza);
        const bakiye = muvNo ? (muvekkilMalisi(o.magaza, muvNo, gun)?.masraf?.bakiye ?? 0) : 0;
        const t = raporTaslagi({ tur, satir, durusmalar: tumDurusmalar, sureler: sureGorunum(sureler, kayit, gun, sureli, null, tur).acik, masrafAcigi: bakiye < 0 ? kurusMetni(-bakiye) : "", gun, gecmis: dosyaGecmisi(foto, kayit) });
        const sorumlu = hucre(satir, "sorumlu");
        const kisi = ekip.find((x) => x.kisa === sorumlu)?.ad ?? "";
        const avukatAdi = (ad: string) => `Av. ${ad.replace(/^Av\.?\s*/i, "")}`;
        return (
          <MuvekkilRaporu
            konu={t.konu}
            bolumler={t.bolumler}
            muvekkil={hucre(satir, "muvekkil")}
            yetkili={muvekkil?.yetkili ?? ""}
            referans={kayit}
            avukat={kisi ? avukatAdi(kisi) : ""}
            avukatlar={ekip.filter((x) => x.aktif && x.ad && x.rol !== "Sekreter" && x.rol !== "Stajyer").map((x) => avukatAdi(x.ad))}
            bugunMetni={gunMetni(gun)}
            onKapat={() => setRapor(false)}
            {...(o.modelli ? { yazdirt: async (soru: string, akis: { parca: (p: string) => void; sinyal: AbortSignal }) => {
              // the question carries the report's own facts only: the file's fields (with the office's notes) are not sent.
              // What the turn is comes from the one function that decides every turn; this only carries it out.
              const k = turKur({ yer: "muvekkilRaporu", dosya: { tur: "dosya", klasor: "bagli_degil", klasorBelgeSayisi: 0 }, belge: null, secimVar: false, is: "sor", kaynak: { secilen: 0, ek: 0, kararlar: 0, kaynakKarakter: 0, kesikAdlar: [] }, sablon: null, sabitEfor: "", yazi: soru });
              if (!k.izinli) return { hata: k.eksik };
              const s = await asistanIste(o.islem, { is: k.motorIs, soru: k.soru, kip: k.kip, tekAtim: k.tekAtim, disMetin: k.disMetin, belgeler: [] }, gun, akis);
              const kim = s.durum === "yanit" ? yanitRolu(o.islem, o.magaza, s) : {};
              return s.durum === "yanit" ? { metin: s.metin, ...kim, okunan: [] } : s.durum === "red" ? { hata: hataMetni(s.kod, s.p), kod: s.kod, ...(s.p ? { p: s.p } : {}) } : { hata: "Belge okunamadı." };
            } } : {})}
          />
        );
      })() : null}
      {cikti ? (
        <DosyaCikti
          tur={tur}
          satir={satir}
          durusmalar={durusmalar}
          sureler={sureGorunum(sureler, kayit, gun, sureli, null, tur).acik}
          gorevler={dosyaGorevleri(okuma?.gorevler, kayit, okuma?.emekli).filter((x) => !KAPALI_DURUM.test(x.durum.trim().toLocaleLowerCase("tr")))}
          notlar={duzNotlar(dosyaNotlari(okuma?.notlar, kayit, okuma?.emekli)).slice(-3)}
          para={o.magaza && muvNo ? kapanisParasi(muvekkilMalisi(o.magaza, muvNo, gun), kayit) : []}
          ozet={dosyaOzeti(okuma?.ozetler, kayit, okuma?.emekli)?.metin ?? ""}
          bugunMetni={gunMetni(gun)}
          onBitti={() => setCikti(false)}
        />
      ) : null}
      {duzenleFormu ? <DosyaDuzenle tur={tur} no={kayit} satir={satir} onKapat={() => setDuzenleFormu(false)} /> : null}
      {durumFormu ? <DurumPenceresi tur={tur} no={kayit} simdiki={hucre(satir, "durum")} {...(durumFormu.asama ? { asama: durumFormu.asama } : {})} onKapat={() => setDurumFormu(null)} /> : null}
      {kaldirFormu ? (
        <NedenFormu
          baslik="Yanlış açılan dosyayı kaldır"
          dugme="Kaldır"
          tehlike
          kelime="SİL"
          konu={{ ...kapanisKonusu, ton: "red" }}
          kapanirKalir={{ baslik: "Kalkar", kapanir: "Dosya listelerden kalkar.", kalir: "Başka hiçbir dosya ve kayıt etkilenmez; Drive klasörü olduğu gibi durur." }}
          uyari="Yalnız hiçbir kaydı olmayan (duruşma, süre, görev, tahsilat…) bir dosya kaldırılabilir; gerçek bir dosyayı kapatın."
          mesgul={komut.calisiyor}
          onGonder={async (neden) => {
            const y = await komut.calistir("dosyaSil", { kayitNo: kayit, neden, onayKelimesi: "SİL" });
            if (alindi(y)) location.hash = "#dosyalar";
            return alindi(y);
          }}
          onKapat={() => setKaldirFormu(false)}
        />
      ) : null}
      {sayfaFormu ? <DosyaDuzenleSayfasi tur={tur} no={kayit} okuma={okuma} kapali={kapali} simdiki={{ muvekkil: muvekkil?.kayit ?? hucre(satir, "muvekkilNo"), sorumlu: hucre(satir, "sorumlu"), buro: hucre(satir, "buro"), durum: hucre(satir, "durum") }} onKapat={() => setSayfaFormu(false)} /> : null}
      {birlestirFormu ? <DosyaBirlestir dosya={kayit} okuma={okuma} onKapat={() => setBirlestirFormu(false)} /> : null}
      <div className="pane grow dosya-main dosya-tek">
        <div className="dosya-in">
            <DosyaBasligi g={baslikGirdisi} />
          <div className="dy-sekmeler">
            <Sekmeler etiket="Dosya sekmeleri" sekmeler={sekmeler} secili={sekme} onSec={(id) => setSekme(id as Sekme)} />
          </div>
          <div className="tab-body" role="tabpanel">
            {sekme==="hazirlik" && <DurusmaHazirligi key={[o.profil?.kisa, kayit, sira.find(r => r.tur === "durusma" && !r.bekliyor)?.anahtar, sira.find(r => r.tur === "durusma" && r.bekliyor)?.anahtar].join("|")} kisi={o.profil?.kisa ?? ""} no={kayit} sira={sira} isSayisi={acikIs} belgeSayisi={yazilanlar.length} git={setSekme}/>}
            {sekme === "ozet" ? (
              <OzetSekmesi
                kayit={kayit}
                drive={drive}
                okuma={okuma}
                simdi={simdi}
                tur={tur}
                sureli={sureli}
                sureler={sureler}
                sira={sira}
                gorevler={dosyaGorevleri(okuma?.gorevler, kayit, okuma?.emekli).filter((x) => !KAPALI_DURUM.test(x.durum.trim().toLocaleLowerCase("tr")))}
                bosMetin={sira.length === 0 ? "Yaklaşan duruşma ya da süre yok." : ""}
                asama={<AsamaYeri g={{ tur, satir, asama: { gecerli: gercekAsama(tur, { durum, asama, gecmisDurusma: gecmisDurusmaVarMi(tumDurusmalar, gun) }), girilmis: asama.trim() !== "" }, kapali, yazabilir, onDegistir: () => setDurumFormu({}) }} />}
              />
            ) : null}
            {sekme === "belgeler" ? (
              <div className="dy-yigin">
                <Bolum baslik="Dosya klasörü" eylemler={<button type="button" className="btn sm" aria-label="Belge ekle" onClick={belgeBaslat}>Ekle</button>}>
                  <DriveListesi klasor={drive} dosya={kayit} />
                </Bolum>
                {yazilanlar.length ? (
                <Bolum baslik="Bu dosyada yazılanlar">
                  {(
                    <ul className="lk-l">
                      {yazilanlar.map((t) => (
                        <KayitSatiri
                          key={t.id}
                          ton="deniz"
                          ikon="dilekce"
                          kutuTon="purple"
                          baslik={t.ad}
                          onClick={() => editoruAc(t.id)}
                        />
                      ))}
                    </ul>
                  )}
                </Bolum>
                ) : null}
              </div>
            ) : null}
            {sekme === "is" ? (
              <div className="dy-is-sekme">
            <IsBlok dosyaNo={kayit} okuma={okuma} simdi={simdi} />
            {!kapali ? (
              <AsamaGorevleri
                key={`${kayit}|${asama}`}
                tur={tur}
                asama={gercekAsama(tur, { durum: hucre(satir, "durum"), asama, gecmisDurusma: gecmisDurusmaVarMi(tumDurusmalar, gun) })}
                dosyaNo={kayit}
                sorumlu={hucre(satir, "sorumlu")}
                acik={dosyaGorevleri(okuma?.gorevler, kayit, okuma?.emekli).filter((x) => !KAPALI_DURUM.test(x.durum.trim().toLocaleLowerCase("tr"))).map((x) => x.gorev)}
              />
            ) : null}
              </div>
            ) : null}
            {sekme === "mali" ? <><DosyaMali dosya={kayit} muvekkilNo={hucre(satir, "muvekkilNo")} gun={gun} />{tur === "icra" ? <BorcluOdemeleri dosya={kayit} simdi={simdi} acik={borcluForm} onAc={() => setBorcluForm(true)} onKapat={() => setBorcluForm(false)} /> : null}</> : null}
            {sekme === "gecmis" ? <DosyaGecmis kayitNo={kayit} /> : null}
            {sekme === "bilgiler" ? (
              <div className="dy-bilgi-sekme">
                <DosyaBilgiler no={kayit} bolumler={bilgiBolumleri(tur, satir, gercekAsama(tur, { durum, asama, gecmisDurusma: gecmisDurusmaVarMi(tumDurusmalar, gun) }))} />
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {panelVar ? (
      <YanPanel etiket="Dosya paneli" baslik="Asistan" baslikEylemi={<>{editoreGit}<YeniKonusmaDugmesi kayitNo={kayit} /><SohbetGecmisi kayitNo={kayit} /></>} sinif="dock insp panel" kontrol={yan}>
        <div className="ag-sar" ref={setPanelYeri} />
        {taslak && !taslak.asil && !editorAcik ? (
          // out of sight: the draft that was open stays the Asistan's target, so "İmlece ekle" and "Emsal bul" can still write into it
          <div className="ag-sar" hidden>
            <BelgePencere taslak={taslak} mode="dock" simdi={gun} kim={o.profil?.kisa ?? "oturum"} dosya={agentDosyasi(kagit)} dosyadayiz onKapat={() => setTaslakId(null)} onKol={setTaslakKol} />
          </div>
        ) : null}
      </YanPanel>
      ) : null}
      {panelVar && konusmaYeri ? createPortal(
        <AsistanKonusma
          key={kayit}
          yer={editorde ? "belge" : "dosya"}
          {...(taslakKol ? { taslak: taslakKol } : {})}
          {...(editorde && kagitIstemi ? { istem: kagitIstemi } : {})}
          {...(sahteIctihat ? { ictihat: sahteIctihat } : {})}
          simdi={simdi}
          dosya={{ kayitNo: kayit, baslik: konu, klasor: drive, notlar: asistanNot, emsal: emsalOkuma, ...(editorde ? {} : { oneri: { durusmaGunSonra: durusmaGun, acikSure: sureAdi, ...(durusmaZamani ? { durusmaZamani } : {}), ...(sureSonGun ? { sureSonGun } : {}) } }) }}
          onTaslakAc={editoruAc}
          onBelgeAc={(baslik, metin) => {
            const t = taslakMetinden(baslik, metin, new Date().toISOString(), o.profil?.kisa ?? "oturum", kayit);
            editoruAc(t.id);
            return t.id;
          }}
        />, konusmaKutusu) : null}
      {sonucKayit ? (
        <Pencere baslik="Duruşma sonucu" onKapat={() => setSonucKayit("")} disKapatir={false}>
          <SonucFormu kayitNo={sonucKayit} onKapat={() => setSonucKayit("")} />
        </Pencere>
      ) : null}
    </div></>
  );
}
