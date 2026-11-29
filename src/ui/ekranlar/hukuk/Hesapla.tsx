import { HesapRaporu } from "./HesapRaporu";
import { HesapGirdileri } from "./HesapGirdileri";
import { useState } from "react";
import { bugun as bugunIsoYap } from "../../../cekirdek/tarih";
import { digerHesap, isCezaHesabi } from "../../../servis/hesapIsCeza";
import { HESAP_MODULLERI } from "../../../servis/hesapModul";
import { hesaplaGoster, type HesapAraci, type ResmiGirdi } from "../../../servis/hesapla";
import { donemUcreti, ucretDonemi, type TabloGorunumu } from "../../../servis/resmiGirdi";
import { Ikon } from "../../app/Ikon";
import { Bolum, FormKarti, FormSatiri, ListeKarti, ListeSatiri, type ListeTon } from "../../ds";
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

const BOS: Record<HesapAraci, Record<string, string>> = {
  bilirkisi: { saat: "" },
  asgari: { brut: "" },
};

/** The colour bar of a field of law in the index. */
const GRUP_TONU: Record<string, ListeTon> = { "Usul ve genel": "deniz", "İcra ve iflas": "kiremit", "İş hukuku": "kum", Ceza: "sure", "Aile ve miras": "gul", "Kira ve taşınmaz": "yaprak", Tazminat: "gorev", Ticaret: "gok", "Vergi ve idare": "tas" };

/** Hesapla: an index by field of law; a card opens that calculator's own page. */
export function HesaplaKart({ tablo, gorunum, onTablolar, simdi }: { tablo: ResmiGirdi; gorunum: readonly TabloGorunumu[] | null; onTablolar: () => void; simdi: Date }) {
  const [aranan,setAranan]=useState("");
  const anahtar=(v:string)=>v.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu,"").replaceAll("ı","i");
  const uyuyor=(k:{ad:string;ne:string},grup:string)=>anahtar(aranan).trim().split(/\s+/).every(x=>anahtar(k.ad+" "+k.ne+" "+grup).includes(x));
  const [acik, setAcik] = useState<string | null>(null);
  const [modul, setModul] = useState<string | null>(null);
  const secili = HESAP_MODULLERI.find((m) => m.id === modul);
  if (secili) return <ModulSayfasi modul={secili} gorunum={gorunum} onTablolar={onTablolar} simdi={simdi} onGeri={() => setModul(null)} />;
  const genel = acik ? (isCezaHesabi(acik) ?? digerHesap(acik)) : undefined;
  if (genel) return <GenelHesapSayfasi tanim={genel} gorunum={gorunum} onTablolar={onTablolar} simdi={simdi} onGeri={() => setAcik(null)} />;
  if (acik) return <HesapSayfasi arac={acik as HesapAraci} tablo={tablo} gorunum={gorunum} onTablolar={onTablolar} simdi={simdi} onGeri={() => setAcik(null)} />;
  return (
    <div className="hk-indeks">
      <label className="field">Hesap ara<input className="input" type="search" value={aranan} onChange={e=>setAranan(e.target.value)} placeholder="Örn. SGK rücu, pay devri, kira" /></label>
      {aranan && !HESAP_GRUPLARI.some(g=>g.var.some(k=>uyuyor(k,g.ad)) || HESAP_MODULLERI.some(m=>m.grup===g.ad && uyuyor(m,g.ad))) ? <p role="status">Eşleşen hesap yok.</p> : null}
      {HESAP_GRUPLARI.filter((g) => g.var.some(k=>uyuyor(k,g.ad)) || HESAP_MODULLERI.some((m) => m.grup === g.ad && uyuyor(m,g.ad))).map((g) => (
        <ListeKarti key={g.ad} baslik={g.ad} etiket={g.ad}>
          {g.var.filter(k=>uyuyor(k,g.ad)).map((k) => (
            <ListeSatiri key={k.id} ton={GRUP_TONU[g.ad] ?? "deniz"} baslik={k.ad} alt={k.ne} sag={<Ikon ad="chevR" sm />} onClick={() => setAcik(k.id)} />
          ))}
          {HESAP_MODULLERI.filter((m) => m.grup === g.ad && uyuyor(m,g.ad)).map((m) => (
            <ListeSatiri key={m.id} ton={GRUP_TONU[g.ad] ?? "deniz"} baslik={m.ad} alt={m.ne} sag={<><OnayIsareti id={m.id} /><Ikon ad="chevR" sm /></>} onClick={() => setModul(m.id)} />
          ))}
        </ListeKarti>
      ))}

    </div>
  );
}

function HesapSayfasi({ arac, tablo: kayitliTablo, gorunum, onTablolar, simdi, onGeri }: { arac: HesapAraci; tablo: ResmiGirdi; gorunum: readonly TabloGorunumu[] | null; onTablolar: () => void; simdi: Date; onGeri: () => void }) {
  const o = useOturum();
  const komut = useKomut();
  const [girdi, setGirdi] = useState(BOS);
  const [kayitAcik, setKayitAcik] = useState(false);
  const [not, setNot] = useState("");
  const alan = girdi[arac];
  const gunIso = bugunIsoYap(simdi);
  const [donem, setDonem] = useState<string>(gunIso);
  const ucret = gorunum?.find(t=>t.tanim.ad==="asgari-ucret");
  const tablo = { ...kayitliTablo };
  if (arac==="asgari" && ucret) {
    const tutar=donemUcreti(ucret.satirlar,donem);
    if(tutar) tablo.asgariBrut=tutar;
    else delete tablo.asgariBrut;
  }
  const sonuc = hesaplaGoster(arac, alan, tablo);
  const durum = tabloDurumu(arac, tablo, gorunum, gunIso);
  const kart = hesapKarti(arac);
  const baslik = kart?.ad ?? "";
  const yazabilir = o.magaza !== null && o.profil !== null;
  const [kaynaklar,setKaynaklar]=useState<Record<string,string>>({});
  const kaynakMetni=Object.values(kaynaklar).map(s=>"\nKaynak · "+s).join("");
  const donemsiz = arac === "asgari" && ucret?.satirlar.some(r => r.a === "Brüt asgari ücret") && !ucret.satirlar.some(r => ucretDonemi(r.a));
  const donemNotu = "Eski ücret kaydında yürürlük dönemi yok. Bu tarih için tutarı kaynağından teyit edin.";
  const esasMetin = paragraf(baslik, sonuc, durum.tablolar.filter((t) => t.var).map((t) => t.satir)) + (arac === "asgari" ? "\nHesap tarihi " + donem + " · Brüt asgari ücret " + (alan.asgari ?? tablo.asgariBrut ?? "—") + " TL" : "");

  function yaz(ad: string, deger: string) {
    setKaynaklar(k=>Object.fromEntries(Object.entries(k).filter(([key])=>key!==ad)));
    setNot("");
    setGirdi((once) => ({ ...once, [arac]: { ...once[arac], [ad]: deger } }));
  }

  function deger(ad: string, yedek?: string): string {
    return Object.prototype.hasOwnProperty.call(alan, ad) ? (alan[ad] ?? "") : (yedek ?? "");
  }

  const metin=esasMetin+kaynakMetni+(donemsiz ? "\n"+donemNotu : "");

  async function kopyala() {
    try {
      await navigator.clipboard.writeText(metin);
      setNot("Paragraf kopyalandı.");
    } catch {
      setNot("Kopyalanamadı. Metni seçip kopyalayın.");
    }
  }

  return (
    <section className="hk-sayfa" aria-label={baslik}>
      <div className="hk-ust">
        <button type="button" className="btn ghost sm" onClick={onGeri}>← Hesaplamalar</button>
        <div className="hg-baslik"><h3 className="hk-baslik">{baslik}</h3><OnayIsareti id={arac} /></div>
        <span className="small muted">{hesapGrubu(arac)}</span>
      </div>
      <div className="hk-tablolar" role="group" aria-label="Kullanılan tablolar">
        {durum.tablolar.map((t) =>
          t.var ? (
            <p key={t.ad} className="hk-tablo small muted">{t.satir}{t.not ? ` · ${t.not}` : ""}</p>
          ) : (
            <p key={t.ad} className="hk-tablo hk-tablo-eksik small" role="status">
              {t.satir} · Resmî tablolar'dan yönetici girer <button type="button" className="btn link" onClick={onTablolar}>Resmî tablolar'ı aç</button>
            </p>
          ),
        )}
      </div>
      <div className="hk-iki">
        <FormKarti baslik="Bilgiler" etiket="Bilgiler">
            <HesapGirdileri alanlar={arac==="asgari"?[{ad:"brut",etiket:"Aylık brüt ücret",tur:"para"}]:[{ad:"saat",etiket:"Çalışma saati",tur:"tam"}]} uygula={(ad,v,kaynak)=>{yaz(ad,v);setKaynaklar(k=>({...k,[ad]:kaynak}));}} />
          {arac==="asgari" ? <FormSatiri etiket="Ücretin geçerli olduğu tarih" htmlFor="asgari-donem"><input id="asgari-donem" type="date" className="input" value={donem} onChange={e=>{setDonem(e.target.value);setGirdi(once=>{const {asgari: eski, ...kalan}=once.asgari;void eski;return {...once,asgari:kalan};});}} /></FormSatiri> : null}
          {donemsiz ? <p className="small" role="status">{donemNotu}</p> : null}
          <Alanlar arac={arac} deger={deger} yaz={yaz} tablo={tablo} />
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
                {durum.tablolar.filter((t) => t.var).map((t) => <p key={t.ad} className="small muted">Dayanak: {t.satir}</p>)}
                <div className="btn-row hk-eylem">
                  <button type="button" className="btn" onClick={() => void kopyala()}>Paragraf olarak kopyala</button>
                  <YazdirDugmesi baslik={baslik} buyuk={sonuc.buyuk} alt={sonuc.alt} adimlar={sonuc.adimlar} dayanak={durum.tablolar.filter((t) => t.var).map((t) => t.satir)} simdi={simdi} />
                  <HesapRaporu baslik={baslik} metin={metin} simdi={simdi} />
                  {yazabilir ? <button type="button" className="btn primary" onClick={() => setKayitAcik(true)}>Dosyaya kaydet</button> : null}
                </div>
                {not ? <p className="small muted" role="status">{not}</p> : null}
              </>
            ) : (
              <>
                {!durum.hazir ? <p className="hk-bos" role="status">Bu hesap için {durum.eksik.join(" ve ")} girilmemiş; yönetici Resmî tablolar'a girince burada sonuç görünür.</p> : null}
                {sonuc.metin ? <p className="err" role="status">{sonuc.metin}</p> : null}
                {durum.hazir && !sonuc.metin ? <p className="hk-bos muted">Bilgileri doldurun; sonuç adım adım burada görünür.</p> : null}
              </>
            )}
          </div>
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
            if (tamam) setNot(kaydedildi(y) ? `${dosya} dosyasına not olarak kaydedildi.` : `${dosya} dosyasına henüz kaydedilmedi: Yazılmayı bekleyenler listesinde.`);
            return tamam;
          }}
        />
      ) : null}
    </section>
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
}: {
  arac: HesapAraci;
  deger: (ad: string, yedek?: string) => string;
  yaz: (ad: string, deger: string) => void;
  tablo: ResmiGirdi;
}) {
  if (arac === "bilirkisi") {
    return (
      <>
        <Alan ad="saat" etiket="Çalışma saati" deger={deger("saat")} yaz={yaz} not="Örnek 6 veya 1,5" />
        <Alan ad="taban" etiket="Taban ücret" deger={deger("taban", tablo.blkTaban)} yaz={yaz} />
        <Alan ad="saatUcreti" etiket="Saat ücreti" deger={deger("saatUcreti", tablo.blkSaat)} yaz={yaz} />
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
