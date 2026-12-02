import { SenaryoKiyasi, SenaryoOzeti, type Senaryo } from "./SenaryoKiyasi";
import { HesapGecisi } from "./HesapGecisi";
import { SenaryoMenusu } from "./SenaryoMenusu";
import { useKuralNotu } from "./KuralIncelemeleri";
import { HesapRaporu } from "./HesapRaporu";
import { HesapGirdileri } from "./HesapGirdileri";
import { useState } from "react";
import { bugun as bugunIsoYap } from "../../../cekirdek/tarih";
import { tabloOkuma, type AlanTanimi, type Girdi, type HesapModulu, type ListeTanimi } from "../../../servis/hesapModul";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { Anahtar, Bolum, FormKarti, FormSatiri, ParaAlani, TarihAlani, useToast } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { DosyayaKaydet } from "./DosyayaKaydet";
import { YazdirDugmesi } from "./YazdirDugmesi";
import { paragraf } from "./paragraf";
import { OnayIsareti } from "./OnayIsareti";
import { BekleyenOranUyarisi } from "./oranOzeti";
import { alindi, kaydedildi } from "../../../oturum/kayitSonucu";
import { adresteDosya, useDosyaBaglami } from "./dosyaGirdisi";
import { HesapBaglamiSeridi, HesapGeriBaglantisi } from "./HesapBaglamiSeridi";

type Hucre = { ad: string; etiket: string; tur: AlanTanimi["tur"]; secenekler?: AlanTanimi["secenekler"] };

/** One typed cell: the same control whether it sits in the form or in a row of a list. */
function Kontrol({ id, h, deger, onDegis, simdi, etiket, satirda = false }: { id: string; h: Hucre; deger: string; onDegis: (v: string) => void; simdi: Date; etiket?: string; /** A cell of a list row: the date has no calendar button (the row is narrow). */ satirda?: boolean }) {
  if (h.tur === "para") return <ParaAlani id={id} deger={deger} onDegis={onDegis} {...(etiket ? { etiket } : {})} />;
  if (h.tur === "tarih") return <TarihAlani id={id} deger={deger} onDegis={onDegis} simdi={simdi} kisayol={false} takvim={!satirda} {...(etiket ? { etiket } : {})} />;
  if (h.tur === "secim") {
    return (
      <select id={id} className="select" value={deger} aria-label={etiket} onChange={(e) => onDegis(e.target.value)}>
        {(h.secenekler ?? []).map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
      </select>
    );
  }
  return <input id={id} className="input" inputMode={h.tur === "metin" ? "text" : "decimal"} value={deger} aria-label={etiket} onChange={(e) => onDegis(e.target.value)} />;
}

/** The starting values: a field's own default (a choice, a count). */
function baslangic(alanlar: readonly AlanTanimi[]): Record<string, string> {
  const a: Record<string, string> = {};
  for (const f of alanlar) if (f.varsayilan !== undefined) a[f.ad] = f.varsayilan;
  return a;
}

function ListeBolumu({ liste, satirlar, onDegis, simdi }: { liste: ListeTanimi; satirlar: string[][]; onDegis: (s: string[][]) => void; simdi: Date }) {
  const bos = (): string[] => liste.sutunlar.map((s) => (s.tur === "secim" ? (s.secenekler?.[0]?.id ?? "") : ""));
  const gorunen = satirlar.length > 0 ? satirlar : [bos()];
  const yaz = (i: number, j: number, v: string) => onDegis(gorunen.map((s, n) => (n === i ? s.map((h, m) => (m === j ? v : h)) : s)));
  return (
    <FormKarti baslik={liste.etiket} etiket={liste.etiket}>
      {gorunen.map((satir, i) => (
        <FormSatiri key={`${liste.ad}-${i}`} etiket={`${i + 1}. kalem`}>
          <div className="hk-satir">
            {liste.sutunlar.map((s, j) => (
              <div key={s.ad} className="hk-hucre">
                <span className="small muted" aria-hidden="true">{s.etiket}</span>
                <Kontrol id={`hk-${liste.ad}-${i}-${s.ad}`} h={s} deger={satir[j] ?? ""} onDegis={(v) => yaz(i, j, v)} simdi={simdi} etiket={`${liste.etiket} ${i + 1}. kalem ${s.etiket}`} satirda />
              </div>
            ))}
            {gorunen.length > 1 ? <button type="button" className="btn ghost sm" onClick={() => onDegis(gorunen.filter((_, n) => n !== i))}>Çıkar</button> : null}
          </div>
        </FormSatiri>
      ))}
      <FormSatiri>
        <button type="button" className="btn ghost sm" onClick={() => onDegis([...gorunen, bos()])}>{liste.ekle}</button>
      </FormSatiri>
    </FormKarti>
  );
}

/** A calculator of the Usul ve genel / İcra ve iflas groups: a form of its fields, and the worked result beside it. */
type SenaryoGirdisi = { girdi: Girdi; kaynaklar: Record<string,string> };
type SayfaOzellikleri = { modul: HesapModulu; gorunum: readonly TabloGorunumu[] | null; onTablolar: () => void; simdi: Date; onGeri: () => void };

export function ModulSayfasi(props: SayfaOzellikleri) {
  return <SenaryoKiyasi<SenaryoGirdisi> key={props.modul.id}>{senaryo =>
    <SenaryoFormu key={senaryo.ad} {...props} senaryo={senaryo} />
  }</SenaryoKiyasi>;
}

function SenaryoFormu({ modul, gorunum, onTablolar, simdi, onGeri, senaryo }: SayfaOzellikleri & { senaryo: Senaryo<SenaryoGirdisi> }) {
  const o = useOturum();
  const komut = useKomut();
  // opened from a dosya: the exact facts the file knows arrive in their fields, each with its source line; the rest is one quiet offer
  const dosyadan = useDosyaBaglami(modul.id);
  const [girdi, setGirdi] = useState<Girdi>(() => senaryo.ilk?.girdi ?? ({ alanlar: { ...baslangic(modul.alanlar), ...dosyadan.alanlar }, listeler: {} }));
  const [kayitAcik, setKayitAcik] = useState(false);
  const bildir = useToast();
  const gunIso = bugunIsoYap(simdi);
  const sonuc = modul.hesapla(girdi, tabloOkuma(gorunum), gunIso);
  const yazabilir = o.magaza !== null && o.profil !== null;
  const [kaynaklar,setKaynaklar]=useState<Record<string,string>>(() => senaryo.ilk?.kaynaklar ?? dosyadan.kaynaklar);
  const kaynakMetni=Object.values(kaynaklar).map(s=>"\nKaynak · "+s).join("");
  const esasMetin = sonuc.ok
    ? paragraf(
        modul.ad,
        { ok: true, metin: "", buyuk: sonuc.cikti.buyuk, ...(sonuc.cikti.alt ? { alt: sonuc.cikti.alt } : {}), ...(sonuc.cikti.ikinci ? { ikinci: sonuc.cikti.ikinci } : {}), ...(sonuc.cikti.ikinciAlt ? { ikinciAlt: sonuc.cikti.ikinciAlt } : {}), adimlar: sonuc.cikti.satirlar.map((s) => `${s.metin} (${s.kural})`) },
        sonuc.cikti.dayanak,
      )
    : "";

  function yaz(ad: string, deger: string) {
    setKaynaklar(k=>Object.fromEntries(Object.entries(k).filter(([key])=>key!==ad)));
    setGirdi((once) => ({ ...once, alanlar: { ...once.alanlar, [ad]: deger } }));
  }

  const kullanilan = modul.alanlar.filter(a => (!a.gorunur || a.gorunur(girdi.alanlar)) && girdi.alanlar[a.ad]).map(a => a.etiket + " = " + girdi.alanlar[a.ad]);
  for (const liste of modul.listeler ?? []) {
    for (const row of girdi.listeler[liste.ad] ?? []) {
      kullanilan.push(liste.etiket + " · " + row.map((v,i)=>(liste.sutunlar[i]?.etiket??"") + " " + v).join(" · "));
    }
  }
  const kuralNotu = useKuralNotu(modul.grup);
  const metin=[esasMetin,...kullanilan,...(sonuc.ok?sonuc.cikti.uyarilar:[])].join("\n")+kaynakMetni + (kuralNotu ? "\n" + kuralNotu : "");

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
    {senaryo.acik && <SenaryoOzeti alanlar={Object.fromEntries([...modul.alanlar.filter(a=>!a.gorunur || a.gorunur(girdi.alanlar)).map(a=>[a.etiket,girdi.alanlar[a.ad] ?? ""]), ...(modul.listeler ?? []).flatMap(l=>(girdi.listeler[l.ad] ?? []).flatMap((row,i)=>l.sutunlar.map((c,j)=>[l.etiket+" "+(i+1)+" · "+c.etiket,row[j] ?? ""])))])} ad={senaryo.ad} sonuc={sonuc.ok ? [sonuc.cikti.buyuk, sonuc.cikti.alt].filter(Boolean).join(" · ") : (sonuc.metin || (sonuc.eksikTablo ? "Resmî tablo eksik" : "Girdileri tamamlayın"))} dokum={metin} />}
    {senaryo.etkin && (    <section className="hk-sayfa" aria-label={modul.ad}>
      <div className="hk-ust">
        <HesapGeriBaglantisi dosyaNo={adresteDosya(location.hash)} onGeri={onGeri} />
        <h3 className="hk-baslik">{modul.ad}</h3>
        <span className="small muted">{modul.grup}</span>
        <OnayIsareti id={modul.id} />
      <span className="grow" />
      <HesapGecisi sonuca/>
      {!senaryo.acik && <SenaryoMenusu onBaslat={() => senaryo.baslat({ girdi,kaynaklar })} />}
      </div>
      <HesapBaglamiSeridi
        baglam={dosyadan}
        alanlar={[...modul.alanlar.map((a) => ({ ad: a.ad, etiket: a.etiket, tur: a.tur === "onay" ? "evet" : a.tur, ...(a.secenekler ? { secenekler: a.secenekler.map((x) => ({ deger: x.id, etiket: x.ad })) } : {}) })), ...(modul.listeler ?? []).map((l) => ({ ad: l.ad, etiket: l.etiket, tur: "liste" }))]}
        listeler={(modul.listeler ?? []).map((l) => ({ ad: l.ad, sutunlar: l.sutunlar }))}
        uygula={(ad, v, kaynak) => { yaz(ad, v); setKaynaklar((k) => ({ ...k, [ad]: kaynak })); }}
        satirEkle={(ad, satirlar) => setGirdi((once) => ({ ...once, listeler: { ...once.listeler, [ad]: [...(once.listeler[ad] ?? []).filter((r) => r.some((h) => h !== "")), ...satirlar] } }))}
      />
      {!sonuc.ok && sonuc.eksikTablo ? (
        <p className="hk-tablo hk-tablo-eksik small" role="status">
          {sonuc.metin} <button type="button" className="btn link" onClick={onTablolar}>Resmî tablolar'ı aç</button>
        </p>
      ) : null}
      <BekleyenOranUyarisi tablolar={modul.tablolar} />
      {kuralNotu ? <p className="hk-uyari small" role="status">{kuralNotu}</p> : null}
      <div className="hk-iki">
        <div className="hk-yigin">
          <FormKarti baslik="Bilgiler" etiket="Bilgiler">
            <HesapGirdileri alanlar={modul.alanlar.filter(a=>!a.gorunur || a.gorunur(girdi.alanlar))} uygula={(ad,v,kaynak)=>{yaz(ad,v);setKaynaklar(k=>({...k,[ad]:kaynak}));}} />
            {modul.alanlar.filter((f) => !f.gorunur || f.gorunur(girdi.alanlar)).map((f) =>
              f.tur === "onay" ? (
                <FormSatiri key={f.ad}>
                  <Anahtar etiket={f.etiket} acik={girdi.alanlar[f.ad] === "1"} onDegis={(a) => yaz(f.ad, a ? "1" : "")} />
                </FormSatiri>
              ) : (
                <FormSatiri key={f.ad} etiket={f.etiket} htmlFor={`hk-${f.ad}`} not={kaynaklar[f.ad] ?? f.not}>
                  <Kontrol id={`hk-${f.ad}`} h={f} deger={girdi.alanlar[f.ad] ?? ""} onDegis={(v) => yaz(f.ad, v)} simdi={simdi} />
                </FormSatiri>
              ),
            )}
          </FormKarti>
          {(modul.listeler ?? []).map((l) => (
            <ListeBolumu key={l.ad} liste={l} satirlar={girdi.listeler[l.ad] ?? []} simdi={simdi} onDegis={(s) => setGirdi((once) => ({ ...once, listeler: { ...once.listeler, [l.ad]: s } }))} />
          ))}
        </div>
        <Bolum baslik="Sonuç">
          <div className="hk-son" aria-live="polite">
            {sonuc.ok ? (
              <>
                <p className="hk-buyuk num">{sonuc.cikti.buyuk}</p>
                {sonuc.cikti.alt ? <p className="small muted">{sonuc.cikti.alt}</p> : null}
                {sonuc.cikti.ikinci ? (
                  <>
                    <p className="hk-buyuk hk-ikinci num">{sonuc.cikti.ikinci}</p>
                    {sonuc.cikti.ikinciAlt ? <p className="small muted">{sonuc.cikti.ikinciAlt}</p> : null}
                  </>
                ) : null}
                <ol className="hk-adimlar">
                  {sonuc.cikti.satirlar.map((s, i) => (
                    <li key={`${i}-${s.metin}`}>
                      <span>
                        {s.metin}
                        <span className="small muted hk-kural">{s.kural}</span>
                      </span>
                    </li>
                  ))}
                </ol>
                {sonuc.cikti.dayanak.map((d) => <p key={d} className="small muted">Dayanak: {d}</p>)}
                {sonuc.cikti.uyarilar.map((u) => <p key={u} className="small hk-uyari">{u}</p>)}
                <div className="btn-row hk-eylem">
                  <button type="button" className="btn" onClick={() => void kopyala()}>Paragraf olarak kopyala</button>
                  <YazdirDugmesi baslik={`${modul.ad} hesabı`} buyuk={sonuc.cikti.buyuk} alt={sonuc.cikti.alt} adimlar={sonuc.cikti.satirlar.map((s) => (s.kural ? `${s.metin} (${s.kural})` : s.metin))} dayanak={sonuc.cikti.dayanak} simdi={simdi} />
                  <HesapRaporu baslik={modul.ad} metin={metin} simdi={simdi} />
                  {yazabilir ? <button type="button" className="btn primary" onClick={() => setKayitAcik(true)}>Dosyaya kaydet</button> : null}
                </div>
              </>
            ) : sonuc.eksikTablo ? (
              <p className="hk-bos muted">Bu hesap için resmî tablo girilince sonuç burada adım adım görünür.</p>
            ) : sonuc.metin ? (
              <p className="err" role="status">{sonuc.metin}</p>
            ) : (
              <p className="hk-bos muted">Bilgileri doldurun; sonuç adım adım burada görünür.</p>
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
