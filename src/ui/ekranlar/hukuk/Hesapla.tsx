import { SenaryoKiyasi, SenaryoOzeti, type Senaryo } from "./SenaryoKiyasi";
import { HesapGecisi } from "./HesapGecisi";
import { SenaryoMenusu } from "./SenaryoMenusu";
import { useKuralNotu } from "./KuralIncelemeleri";
import { BILIRKISI_KAYNAK, BILIRKISI_MERCILERI } from "../../../servis/hesapla";
import { RakamlariGuncelle } from "./RakamlariGuncelle";
import { HesapRaporu } from "./HesapRaporu";
import { HesapGirdileri } from "./HesapGirdileri";
import { useEffect, useState } from "react";
import { bugun as bugunIsoYap } from "../../../cekirdek/tarih";
import { digerHesap, isCezaHesabi } from "../../../servis/hesapIsCeza";
import { HESAP_MODULLERI } from "../../../servis/hesapModul";
import { hesaplaGoster, type HesapAraci, type ResmiGirdi } from "../../../servis/hesapla";
import { donemUcreti, ucretDonemi, type TabloGorunumu } from "../../../servis/resmiGirdi";
import { Ikon } from "../../app/Ikon";
import { modulYaz } from "../../app/sekmeAdresi";
import { Bolum, FormKarti, FormSatiri, ListeKarti, ListeSatiri, useToast } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { DosyayaKaydet } from "./DosyayaKaydet";
import { YazdirDugmesi } from "./YazdirDugmesi";
import { GenelHesapSayfasi } from "./GenelHesap";
import { HESAP_GRUPLARI, hesapGrubu, hesapKarti } from "./katalog";
import { ModulSayfasi } from "./ModulSayfasi";
import { OnayIsareti } from "./OnayIsareti";
import { paragraf } from "./paragraf";
import { tabloDurumu } from "./tabloDurumu";
import { alindi, kaydedildi } from "../../../oturum/kayitSonucu";
import { hesapTanimi } from "../../../alan/hesap/sorguKatalog";
import { adresteDosya, useDosyaBaglami } from "./dosyaGirdisi";
import { HesapBaglamiSeridi, HesapGeriBaglantisi } from "./HesapBaglamiSeridi";

const ALAN_ADLARI: Record<string,string> = {mod:"Hesap türü",kisi:"Kişi türü",saat:"Saat",merci:"Merci",gorev:"Görevlendirme tarihi",brut:"Brüt tutar",asgari:"Brüt asgari ücret",oran:"Oran",gider:"Belgeli gider",odeme:"Ödeme",takdir:"Takdir edilen tutar"};
const BOS: Record<HesapAraci, Record<string, string>> = {
  bilirkisi: { mod: "resmi", kisi: "gercek", saat: "" },
  asgari: { brut: "" },
};


/** Hesapla: an index by field of law; a card opens that calculator's own page. */
export function HesaplaKart({ tablo, gorunum, onTablolar, simdi }: { tablo: ResmiGirdi; gorunum: readonly TabloGorunumu[] | null; onTablolar: () => void; simdi: Date }) {
  const [aranan,setAranan]=useState("");
  const anahtar=(v:string)=>v.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu,"").replaceAll("ı","i");
  const uyuyor=(k:{ad:string;ne:string},grup:string)=>anahtar(aranan).trim().split(/\s+/).every(x=>anahtar(k.ad+" "+k.ne+" "+grup).includes(x));
  // an address may name the calculator to open (`#hukuk?s=hesap&modul=icra-dosya&dosya=İ-0007`, from a dosya's İşlemler menu)
  const adresteki = () => new URLSearchParams(location.hash.split("?")[1] ?? "").get("modul") ?? "";
  const modulMu = (id: string) => HESAP_MODULLERI.some((m) => m.id === id);
  const kartMi = (id: string) => id !== "" && !modulMu(id) && (hesapKarti(id) !== undefined || isCezaHesabi(id) !== undefined || digerHesap(id) !== undefined);
  const [acik, setAcik] = useState<string | null>(() => (kartMi(adresteki()) ? adresteki() : null));
  const [modul, setModul] = useState<string | null>(() => (modulMu(adresteki()) ? adresteki() : null));
  useEffect(() => {
    const dinle = () => {
      if (!location.hash.startsWith("#hukuk")) return;
      const id = adresteki();
      if (modulMu(id)) { setAcik(null); setModul(id); }
      else if (kartMi(id)) { setModul(null); setAcik(id); }
      else if (new URLSearchParams(location.hash.split("?")[1] ?? "").get("s") === "hesap") { setModul(null); setAcik(null); }
    };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // opening or leaving a calculator shows at once and is written into the address (`&modul=`)
  const git = (id: string | null) => {
    setModul(id !== null && modulMu(id) ? id : null);
    setAcik(id !== null && !modulMu(id) ? id : null);
    modulYaz(id);
  };
  const secili = HESAP_MODULLERI.find((m) => m.id === modul);
  if (secili) return <ModulSayfasi modul={secili} gorunum={gorunum} onTablolar={onTablolar} simdi={simdi} onGeri={() => git(null)} />;
  const genel = acik ? (isCezaHesabi(acik) ?? digerHesap(acik)) : undefined;
  if (genel) return <GenelHesapSayfasi tanim={genel} gorunum={gorunum} onTablolar={onTablolar} simdi={simdi} onGeri={() => git(null)} />;
  if (acik) return <HesapSayfasi arac={acik as HesapAraci} tablo={tablo} gorunum={gorunum} onTablolar={onTablolar} simdi={simdi} onGeri={() => git(null)} />;
  return (
    <div className="hk-indeks">
      <div className="btn-row"><RakamlariGuncelle gorunum={gorunum ?? []} /></div>
      <label className="field">Hesap ara<input className="input" type="search" value={aranan} onChange={e=>setAranan(e.target.value)} placeholder="Örn. SGK rücu, pay devri, kira" /></label>
      {aranan && !HESAP_GRUPLARI.some(g=>g.var.some(k=>uyuyor(k,g.ad)) || HESAP_MODULLERI.some(m=>m.grup===g.ad && uyuyor(m,g.ad))) ? <p role="status">Eşleşen hesap yok.</p> : null}
      {HESAP_GRUPLARI.filter((g) => g.var.some(k=>uyuyor(k,g.ad)) || HESAP_MODULLERI.some((m) => m.grup === g.ad && uyuyor(m,g.ad))).map((g) => (
        <ListeKarti key={g.ad} baslik={g.ad} etiket={g.ad}>
          {g.var.filter(k=>uyuyor(k,g.ad)).map((k) => (
            <ListeSatiri key={k.id} ton="tas" sinif="ls-serit-yok" baslik={k.ad} alt={k.ne} sag={<Ikon ad="chevR" sm />} onClick={() => git(k.id)} />
          ))}
          {HESAP_MODULLERI.filter((m) => m.grup === g.ad && uyuyor(m,g.ad)).map((m) => (
            <ListeSatiri key={m.id} ton="tas" sinif="ls-serit-yok" baslik={m.ad} alt={m.ne} sag={<><OnayIsareti id={m.id} /><Ikon ad="chevR" sm /></>} onClick={() => git(m.id)} />
          ))}
        </ListeKarti>
      ))}

    </div>
  );
}

type SenaryoGirdisi = { girdi: typeof BOS; donem: string; kaynaklar: Record<string,string> };
type SayfaOzellikleri = { arac: HesapAraci; tablo: ResmiGirdi; gorunum: readonly TabloGorunumu[] | null; onTablolar: () => void; simdi: Date; onGeri: () => void };

function HesapSayfasi(props: SayfaOzellikleri) {
  return <SenaryoKiyasi<SenaryoGirdisi> key={props.arac}>{senaryo =>
    <SenaryoFormu key={senaryo.ad} {...props} senaryo={senaryo} />
  }</SenaryoKiyasi>;
}

function SenaryoFormu({ arac, tablo: kayitliTablo, gorunum, onTablolar, simdi, onGeri, senaryo }: SayfaOzellikleri & { senaryo: Senaryo<SenaryoGirdisi> }) {
  const o = useOturum();
  const komut = useKomut();
  // opened from a dosya: what the file offers this calculator (the expert's documented expense rows)
  const dosyadan = useDosyaBaglami(arac);
  const [girdi, setGirdi] = useState(() => senaryo.ilk?.girdi ?? { ...BOS, [arac]: { ...BOS[arac], ...dosyadan.alanlar } });
  const [kayitAcik, setKayitAcik] = useState(false);
  const bildir = useToast();
  const alan = girdi[arac];
  const gunIso = bugunIsoYap(simdi);
  const [donem, setDonem] = useState<string>(() => senaryo.ilk?.donem ?? gunIso);
  const ucret = gorunum?.find(t=>t.tanim.ad==="asgari-ucret");
  const tablo = { ...kayitliTablo };
  if (arac==="asgari" && ucret) {
    const tutar=donemUcreti(ucret.satirlar,donem);
    if(tutar) tablo.asgariBrut=tutar;
    else delete tablo.asgariBrut;
  }
  const resmi = arac === "bilirkisi" && alan.mod === "resmi";
  const uzmanTablosu = gorunum?.find(t => t.tanim.ad === "bilirkisi");
  const sonuc = resmi && uzmanTablosu?.bozuk ? { ok: false, metin: "Bilirkişi tablosu okunamadı. Resmî tabloları kontrol edin.", adimlar: [] } : hesaplaGoster(arac, alan, tablo, uzmanTablosu?.satirlar);
  const durum = tabloDurumu(arac, tablo, gorunum, gunIso);
  const kart = hesapKarti(arac);
  const baslik = kart?.ad ?? "";
  const yazabilir = o.magaza !== null && o.profil !== null;
  const [kaynaklar,setKaynaklar]=useState<Record<string,string>>(() => senaryo.ilk?.kaynaklar ?? dosyadan.kaynaklar);
  const kaynakMetni=Object.values(kaynaklar).map(s=>"\nKaynak · "+s).join("");
  const donemsiz = arac === "asgari" && ucret?.satirlar.some(r => r.a === "Brüt asgari ücret") && !ucret.satirlar.some(r => ucretDonemi(r.a));
  const donemNotu = "Eski ücret kaydında yürürlük dönemi yok. Bu tarih için tutarı kaynağından teyit edin.";
  const esasMetin = paragraf(baslik, sonuc, resmi ? [] : durum.tablolar.filter((t) => t.var).map((t) => t.satir)) + (arac === "asgari" ? "\nHesap tarihi " + donem + " · Brüt asgari ücret " + (alan.asgari ?? tablo.asgariBrut ?? "—") + " TL" : "");

  function yaz(ad: string, deger: string) {
    setKaynaklar(k=>Object.fromEntries(Object.entries(k).filter(([key])=>key!==ad)));
    setGirdi((once) => ({ ...once, [arac]: { ...once[arac], [ad]: deger } }));
  }

  function deger(ad: string, yedek?: string): string {
    return Object.prototype.hasOwnProperty.call(alan, ad) ? (alan[ad] ?? "") : (yedek ?? "");
  }

  const kuralNotu = useKuralNotu(hesapGrubu(arac));
  const metin=esasMetin+kaynakMetni+(donemsiz ? "\n"+donemNotu : "") + (kuralNotu ? "\n" + kuralNotu : "");

  async function kopyala() {
    try {
      await navigator.clipboard.writeText(metin);
      bildir({ metin: "Paragraf kopyalandı.", tur: "tamam" });
    } catch {
      bildir({ metin: "Kopyalanamadı. Metni seçip kopyalayın.", tur: "hata" });
    }
  }

  return (
    <>
    {senaryo.acik && <SenaryoOzeti alanlar={Object.fromEntries([...Object.entries(alan).map(([ad,v])=>[ALAN_ADLARI[ad] ?? ad,v]), ...(arac==="asgari" ? [["Ücret tarihi",donem]] : [])])} ad={senaryo.ad} sonuc={sonuc.ok ? [sonuc.buyuk, sonuc.alt].filter(Boolean).join(" · ") : (sonuc.metin || (!durum.hazir ? durum.eksik.join(", ") + " eksik" : "Girdileri tamamlayın"))} dokum={metin} />}
    {senaryo.etkin && (    <section className="hk-sayfa" aria-label={baslik}>
      <div className="hk-ust">
        <HesapGeriBaglantisi dosyaNo={adresteDosya(location.hash)} onGeri={onGeri} />
        <div className="hg-baslik"><h3 className="hk-baslik">{baslik}</h3><OnayIsareti id={arac} /></div>
        <span className="small muted">{hesapGrubu(arac)}</span>
      <span className="grow" />
      <HesapGecisi sonuca/>
      {!senaryo.acik && <SenaryoMenusu onBaslat={() => senaryo.baslat({ girdi,donem,kaynaklar })} />}
      </div>
      <div className="hk-tablolar" role="group" aria-label="Kullanılan tablolar">
        {resmi ? <p className="small"><a href={BILIRKISI_KAYNAK} target="_blank" rel="noopener">Bilirkişilik Asgari Ücret Tarifesi (2026)</a>{/* yil-izinli: the link names the published 2026 tariff it points to */} · <button type="button" className="btn link" onClick={onTablolar}>Resmî tabloları aç</button></p> : durum.tablolar.map((t) =>
          t.var ? (
            <p key={t.ad} className="hk-tablo small muted">{t.satir}{t.not ? ` · ${t.not}` : ""}</p>
          ) : (
            <p key={t.ad} className="hk-tablo hk-tablo-eksik small" role="status">
              {t.satir} · Resmî tablolar'dan yönetici girer <button type="button" className="btn link" onClick={onTablolar}>Resmî tablolar'ı aç</button>
            </p>
          ),
        )}
      </div>
      {kuralNotu ? <p className="hk-uyari small" role="status">{kuralNotu}</p> : null}
      <HesapBaglamiSeridi baglam={dosyadan} alanlar={hesapTanimi(arac)?.alanlar ?? []} uygula={(ad, v, kaynak) => { yaz(ad, v); setKaynaklar((k) => ({ ...k, [ad]: kaynak })); }} />
      <div className="hk-iki">
        <FormKarti baslik="Bilgiler" etiket="Bilgiler">
            {!resmi && <HesapGirdileri alanlar={arac==="asgari"?[{ad:"brut",etiket:"Aylık brüt ücret",tur:"para"}]:[{ad:"saat",etiket:"Çalışma saati",tur:"tam"}]} uygula={(ad,v,kaynak)=>{yaz(ad,v);setKaynaklar(k=>({...k,[ad]:kaynak}));}} />}
          {arac==="asgari" ? <FormSatiri etiket="Ücretin geçerli olduğu tarih" htmlFor="asgari-donem"><input id="asgari-donem" type="date" className="input" value={donem} onChange={e=>{setDonem(e.target.value);setGirdi(once=>{const {asgari: eski, ...kalan}=once.asgari;void eski;return {...once,asgari:kalan};});}} /></FormSatiri> : null}
          {donemsiz ? <p className="small" role="status">{donemNotu}</p> : null}
          <Alanlar arac={arac} deger={deger} yaz={yaz} tablo={tablo} kaynaklar={kaynaklar} />
        </FormKarti>
        <Bolum baslik="Sonuç">
          <div className="hk-son" aria-live="polite">
            {sonuc.ok && sonuc.buyuk ? (
              <>
                <p className="hk-buyuk num">{sonuc.buyuk}</p>
                {sonuc.alt ? <p className="small muted">{sonuc.alt}</p> : null}
                {sonuc.ikinci ? (
                  <>
                    <p className="small muted hk-ikinci-ad">Anapara ile toplam</p>
                    <p className="hk-buyuk hk-ikinci num">{sonuc.ikinci}</p>
                    {sonuc.ikinciAlt ? <p className="small muted">{sonuc.ikinciAlt}</p> : null}
                  </>
                ) : null}
                <ol className="hk-adimlar">
                  {sonuc.adimlar.map((satir) => (
                    <li key={satir}>{satir}</li>
                  ))}
                </ol>
                {!resmi && durum.tablolar.filter((t) => t.var).map((t) => <p key={t.ad} className="small muted">Dayanak: {t.satir}</p>)}
                <div className="btn-row hk-eylem">
                  <button type="button" className="btn" onClick={() => void kopyala()}>Paragraf olarak kopyala</button>
                  <YazdirDugmesi baslik={baslik} buyuk={sonuc.buyuk} alt={sonuc.alt} adimlar={sonuc.adimlar} dayanak={resmi ? [] : durum.tablolar.filter((t) => t.var).map((t) => t.satir)} simdi={simdi} />
                  <HesapRaporu baslik={baslik} metin={metin} simdi={simdi} />
                  {yazabilir ? <button type="button" className="btn primary" onClick={() => setKayitAcik(true)}>Dosyaya kaydet</button> : null}
                </div>
              </>
            ) : (
              <>
                {!resmi && !durum.hazir ? <p className="hk-bos" role="status">Bu hesap için {durum.eksik.join(" ve ")} girilmemiş; yönetici Resmî tablolar'a girince burada sonuç görünür.</p> : null}
                {sonuc.metin ? <p className="err" role="status">{sonuc.metin}</p> : null}
                {durum.hazir && !sonuc.metin ? <p className="hk-bos muted">Bilgileri doldurun; sonuç adım adım burada görünür.</p> : null}
              </>
            )}
          </div>
          <HesapGecisi/>
        </Bolum>
      </div>
      {kayitAcik ? (
        <DosyayaKaydet
          baslik="Dosyaya kaydet"
          bugun={gunIso}
          onKapat={() => setKayitAcik(false)}
          kaydet={async (dosya) => {
            const y = await komut.calistir("notEkle", { dosya, metin });
            const tamam = alindi(y);
            if (tamam) bildir({ metin: kaydedildi(y) ? `${dosya} dosyasına not olarak kaydedildi.` : `${dosya} dosyasına henüz kaydedilmedi: Yazılmayı bekleyenler listesinde.`, tur: kaydedildi(y) ? "tamam" : "bilgi" });
            return tamam;
          }}
        />
      ) : null}
    </section>)}
    </>
  );
}

function Alan({ ad, etiket, deger, yaz, not }: { ad: string; etiket: string; deger: string; yaz: (ad: string, deger: string) => void; not?: string }) {
  return (
    <FormSatiri etiket={etiket} htmlFor={`hk-${ad}`} not={not}>
      <input id={`hk-${ad}`} className="input" inputMode="decimal" value={deger} onChange={(e) => yaz(ad, e.target.value)} />
    </FormSatiri>
  );
}

function Alanlar({
  arac,
  deger,
  yaz,
  tablo,
  kaynaklar,
}: {
  kaynaklar: Record<string, string>;
  arac: HesapAraci;
  deger: (ad: string, yedek?: string) => string;
  yaz: (ad: string, deger: string) => void;
  tablo: ResmiGirdi;
}) {
  if (arac === "bilirkisi") {
    return (
      <>
        <label className="field">Hesap türü<select className="select" value={deger("mod", "resmi")} onChange={e=>yaz("mod",e.target.value)}><option value="resmi">Görevlendirme tarifesi</option><option value="ozel">Özel saatlik çalışma tahmini</option></select></label>
        {deger("mod", "resmi") === "resmi" ? <>
          <label className="field">Görevlendirme tarihi<input className="input" type="date" value={deger("tarih")} onChange={e=>yaz("tarih",e.target.value)}/></label>
          <label className="field">Bilirkişi türü<select className="select" value={deger("kisi","gercek")} onChange={e=>yaz("kisi",e.target.value)}><option value="gercek">Gerçek kişi</option><option value="tuzel">Özel hukuk tüzel kişisi</option></select></label>
          <label className="field">Görevlendiren merci<select className="select" value={deger("merci")} onChange={e=>yaz("merci",e.target.value)}><option value="">Seçin</option>{BILIRKISI_MERCILERI.map(([id,ad])=><option key={id} value={id}>{ad}</option>)}</select></label>
          <label className="field">Rapor türü<select className="select" value={deger("rapor","ilk")} onChange={e=>{yaz("rapor",e.target.value);yaz("takdir","");yaz("karar","");}}><option value="ilk">İlk rapor</option><option value="yeni-soru">Ek rapor · yeni soru</option><option value="tamamlama">Ek rapor · eksiklik veya cevapsız soru</option></select></label>
          <label className="field">Ödeme kararı<select className="select" value={deger("odeme","normal")} onChange={e=>{yaz("odeme",e.target.value);yaz("takdir","");yaz("gider","");yaz("belge","");yaz("karar","");}}><option value="normal">Tarife veya merciin belirlediği tutar</option><option value="yok">Ücret ve gider ödenmemesi kararı</option></select></label>
          {deger("odeme") !== "yok" && <Alan ad="takdir" etiket="Merci tarafından takdir edilen brüt ücret (varsa)" deger={deger("takdir")} yaz={yaz} not="Karardaki nihai tutarı girin. Seri dosya indirimi veya ek ücret kendiliğinden uygulanmaz."/>}
          {(deger("takdir") || deger("odeme") === "yok") && <label className="field">Merci kararının tarihi veya numarası<input className="input" value={deger("karar")} onChange={e=>yaz("karar",e.target.value)}/></label>}
          {deger("odeme") !== "yok" && <Alan ad="gider" etiket="Belgeli gider (TL)" deger={deger("gider")} yaz={yaz} {...(kaynaklar.gider ? { not: kaynaklar.gider } : {})}/>}
          {deger("gider") && <label className="field">Gider belgesi numarası<input className="input" value={deger("belge")} onChange={e=>yaz("belge",e.target.value)}/></label>}
        </> : <>
        <Alan ad="saat" etiket="Çalışma saati" deger={deger("saat")} yaz={yaz} not="Örnek 6 veya 1,5" />
        <Alan ad="taban" etiket="Taban ücret" deger={deger("taban", tablo.blkTaban)} yaz={yaz} />
        <Alan ad="saatUcreti" etiket="Saat ücreti" deger={deger("saatUcreti", tablo.blkSaat)} yaz={yaz} />
        </>}
      </>
    );
  }
  if (arac === "asgari") {
    return (
      <>
        <Alan ad="brut" etiket="Aylık brüt ücret" deger={deger("brut")} yaz={yaz} />
        <Alan ad="asgari" etiket="Brüt asgari ücret" deger={deger("asgari", tablo.asgariBrut)} yaz={yaz} />
        <Alan ad="tavan" etiket="Kıdem tazminatı tavanı" deger={deger("tavan", tablo.kidemTavan)} yaz={yaz} not="Boş bırakılırsa tavan gösterilmez" />
      </>
    );
  }
  return null;
}
