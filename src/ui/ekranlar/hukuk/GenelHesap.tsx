import { SenaryoKiyasi, SenaryoOzeti, type Senaryo } from "./SenaryoKiyasi";
import { HesapGecisi } from "./HesapGecisi";
import { SenaryoMenusu } from "./SenaryoMenusu";
import { useKuralNotu } from "./KuralIncelemeleri";
import { yillikVergiTablosu, tarifeDegeri } from "../../../servis/resmiGirdi";
import { aylikUcretler, kidemTavaniGunde, resmiGirdiKur, ucretDonemi } from "../../../servis/resmiGirdi";
import { kurusOku, type Kurus } from "../../../cekirdek/para";
import { HesapRaporu } from "./HesapRaporu";
import { HesapGirdileri } from "./HesapGirdileri";
import { useEffect, useMemo, useState } from "react";
import { bugun as bugunIsoYap } from "../../../cekirdek/tarih";
import { type Alan, type HesapTanim } from "../../../servis/hesapIsCeza";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { Bolum, FormKarti, FormSatiri, ParaAlani, TarihAlani, useToast } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { DosyayaKaydet } from "./DosyayaKaydet";
import { yenilemeNotu } from "./yenilemeNotu";
import { YazdirDugmesi } from "./YazdirDugmesi";
import { OnayIsareti } from "./OnayIsareti";
import { alindi, kaydedildi } from "../../../oturum/kayitSonucu";
import { donemSatiri, sonDonemMetni } from "./tabloDonemi";
import { BekleyenOranUyarisi } from "./oranOzeti";
import { hesapTuru, type Okuma } from "./hesapDonemiUi";
import { hesapAktarOku, hesapAktarSil } from "./kayitliHesap";
import { adresteDosya, useDosyaBaglami } from "./dosyaGirdisi";
import { HesapBaglamiSeridi, HesapGeriBaglantisi } from "./HesapBaglamiSeridi";

/** The value a table row holds, as the lawyer would type it. A rate table is read by the day the form names (the row in force), or whole as lines when the value is "*". */
function tabloDegeri(gorunum: readonly TabloGorunumu[] | null, alan: Alan, girilen: (ad: string) => string): string | undefined {
  if (!alan.tablo) return undefined;
  const t = gorunum?.find((x) => x.tanim.ad === alan.tablo?.ad);
  if (!t) return undefined;
  if (t.tanim.ad !== "kidem-tavani" && t.tanim.tur !== "oran") return t.satirlar.find((s) => s.a === alan.tablo?.deger)?.b;
  if (alan.tablo.deger === "*") return t.satirlar.length ? t.satirlar.map((s) => `${s.goster} ${s.b}`).join("\n") : undefined;
  const gun = alan.tablo.donem ? girilen(alan.tablo.donem) : "";
  if (!gun) return undefined;
  if (t.tanim.ad === "kidem-tavani") {
    const r = kidemTavaniGunde(t.satirlar, gun);
    return r.ok ? r.b : undefined;
  }
  return [...t.satirlar].filter((s) => s.a <= gun).sort((x, y) => (x.a < y.a ? 1 : -1))[0]?.b;
}

const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/** One line per table the calculation reads: its state, or the plain sentence that it is not entered. */
function tabloSatirlari(tanim: HesapTanim, gorunum: readonly TabloGorunumu[] | null, deger: (a: Alan) => string, gunIso: string): { ad: string; var: boolean; satir: string; not: string }[] {
  const yil = gunIso.slice(0, 4);
  const sonuc: { ad: string; var: boolean; satir: string; not: string }[] = [];
  for (const a of tanim.alanlar) {
    if (!a.tablo || a.istege || sonuc.some((s) => s.ad === a.tablo?.ad)) continue;
    const hepsi = tanim.alanlar.filter((x) => x.tablo?.ad === a.tablo?.ad);
    const kayit = gorunum?.find((g) => g.tanim.ad === a.tablo?.ad);
    const var_ = kayit?.tanim.tur === "oran" ? kayit.satirlar.length > 0 : hepsi.every((x) => deger(x).trim() !== "");
    if (!var_) {
      // a table read by a day on the form (the severance ceiling by the termination day) names that day, not the current year
      const donemAlani = a.tablo.donem ? tanim.alanlar.find((x) => x.ad === a.tablo?.donem) : undefined;
      const isoGun = donemAlani ? deger(donemAlani).trim() : "";
      const donemMetni = a.tablo.ad === "kidem-tavani" && /^\d{4}-\d{2}-\d{2}$/.test(isoGun) ? `${trGun(isoGun)} tarihi için` : yil;
      sonuc.push({ ad: a.tablo.ad, var: false, satir: `${a.tablo.baslik} ${donemMetni} girilmedi`, not: "" });
      continue;
    }
    const t = gorunum?.find((g) => g.tanim.ad === a.tablo?.ad);
    const gun = t?.elle?.z ? (/^\d{2}\.\d{2}\.\d{4}/.exec(t.elle.z)?.[0] ?? (/^\d{4}-\d{2}-\d{2}/.test(t.elle.z) ? trGun(t.elle.z) : "")) : "";
    sonuc.push({ ad: a.tablo.ad, var: true, satir: gun ? `${a.tablo.baslik} · güncel olarak işaretli ${gun}` : `${a.tablo.baslik} girildi`, not: t ? yenilemeNotu(t, gunIso) : "" });
  }
  return sonuc;
}

/** The page of one calculator that is described by its fields (iş hukuku, ceza): form on the left, the working on the right. */
type SenaryoGirdisi = { girdi: Record<string,string>; dokunuldu: boolean; yil: string; kaynaklar: Record<string,string> };
type SayfaOzellikleri = { tanim: HesapTanim; gorunum: readonly TabloGorunumu[] | null; onTablolar: () => void; simdi: Date; onGeri: () => void };

export function GenelHesapSayfasi(props: SayfaOzellikleri) {
  return <SenaryoKiyasi<SenaryoGirdisi> key={props.tanim.id}>{senaryo =>
    <SenaryoFormu key={senaryo.ad} {...props} senaryo={senaryo} />
  }</SenaryoKiyasi>;
}

function SenaryoFormu({ tanim, gorunum, onTablolar, simdi, onGeri, senaryo }: SayfaOzellikleri & { senaryo: Senaryo<SenaryoGirdisi> }) {
  const o = useOturum();
  const komut = useKomut();
  // opened from a saved calculation ("Yeni oranla karşılaştır"): the same inputs, today's tables, the saved result beside the new one
  const [aktar] = useState(() => (senaryo.ilk ? null : hesapAktarOku(tanim.id)));
  useEffect(() => { if (aktar) hesapAktarSil(); }, [aktar]);
  // opened from a dosya: the exact facts of the file start in their fields, each with its source line
  const dosyadan = useDosyaBaglami(tanim.id);
  const [girdi, setGirdi] = useState<Record<string, string>>(() => senaryo.ilk?.girdi ?? aktar?.girdi ?? dosyadan.alanlar);
  const [dokunuldu, setDokunuldu] = useState(() => senaryo.ilk?.dokunuldu ?? aktar !== null);
  const [kayitAcik, setKayitAcik] = useState(false);
  const bildir = useToast();
  const gunIso = bugunIsoYap(simdi);

  const bordro = tanim.id === "bruttennete" || tanim.id === "nettenbrute";
  const [yil, setYil] = useState(() => senaryo.ilk?.yil ?? gunIso.slice(0, 4));
  const ucretler = gorunum?.find(t => t.tanim.ad === "asgari-ucret")?.satirlar ?? [];
  const tarihli = bordro && ucretler.some(r => ucretDonemi(r.a));
  const aylik = tarihli ? aylikUcretler(ucretler, yil) : null;
  const ayKurus = aylik?.map(v => kurusOku(v)).flatMap(k => k.ok ? [k.deger] : []) as Kurus[] | undefined;
  const vergiYili = bordro ? yil : girdi.yil ?? (girdi.satisGun ?? girdi.satis ?? "").slice(0,4);
  function deger(a: Alan): string {
    if (tarihli && a.ad === "asgari") return aylik?.[Number(girdi.ilkAy ?? 1) - 1] ?? "";
    if (Object.prototype.hasOwnProperty.call(girdi, a.ad)) return girdi[a.ad] ?? "";
    if (a.tablo && yillikVergiTablosu(a.tablo.ad)) {
      const rows = gorunum?.find(t => t.tanim.ad === a.tablo!.ad)?.satirlar ?? [];
      return tarifeDegeri(rows, vergiYili, a.tablo.deger) ?? "";
    }
    const donemi = (ad: string): string => {
      const f = tanim.alanlar.find((x) => x.ad === ad);
      return f ? deger(f) : "";
    };
    return tabloDegeri(gorunum, a, donemi) ?? a.varsayilan ?? (a.tur === "evet" ? "hayir" : "");
  }
  function vergiAlanlariniTemizle(once: Record<string,string>) {
    const fields = tanim.alanlar.filter(a => a.tablo && yillikVergiTablosu(a.tablo.ad));
    return Object.fromEntries(Object.entries(once).filter(([key]) => !fields.some(f => f.ad === key)));
  }
  function yaz(ad: string, v: string) {
    setKaynaklar(k=>Object.fromEntries(Object.entries(k).filter(([key])=>key!==ad)));
    setDokunuldu(true);
    const yılDegisti = ["yil","satis","satisGun"].includes(ad) && v.slice(0,4) !== girdi[ad]?.slice(0,4);
    if (yılDegisti) setKaynaklar(vergiAlanlariniTemizle);
    setGirdi((once) => ({ ...(yılDegisti ? vergiAlanlariniTemizle(once) : once), [ad]: v }));
  }

  const ham: Record<string, string> = {};
  for (const a of tanim.alanlar) ham[a.ad] = deger(a);
  const gorunenAlanlar=tanim.alanlar.filter(a=>!a.gorunur || a.gorunur(ham));
  const sonuc = tarihli && (!ayKurus || ayKurus.length !== 12) ? {ok:false as const, metin:"Seçilen bordro yılı için tüm aylarda geçerli onaylı brüt tutar gerekli."} : tanim.hesapla(ham, ayKurus, gunIso);
  const tablolar = tabloSatirlari({ ...tanim, alanlar: gorunenAlanlar }, gorunum, deger, gunIso).map(t => {
    const overrides = gorunenAlanlar.filter(a => a.tablo?.ad === t.ad && Object.hasOwn(girdi, a.ad) && deger(a) !== "");
    if (!overrides.length && yillikVergiTablosu(t.ad)) {
      return { ...t, satir: t.var ? vergiYili + " yılı gelir vergisi tarifesi" : (vergiYili || "Seçilen yıl") + " için onaylı gelir vergisi tarifesi eksik", not: "" };
    }
    return overrides.length ? { ...t, satir: t.ad + " · Dosyaya özel girdi: " + overrides.map(a => a.etiket).join(", "), not: "" } : t;
  });
  // the period and source the severance ceiling was read from, for the day the form names (the dated lookup of 16-K2-06)
  const kidemAlani = tanim.alanlar.find((a) => a.tablo?.ad === "kidem-tavani" && a.tablo.donem);
  const kidemGunAlani = kidemAlani?.tablo?.donem ? tanim.alanlar.find((x) => x.ad === kidemAlani.tablo?.donem) : undefined;
  const kidemGun = kidemGunAlani ? deger(kidemGunAlani).trim() : "";
  const magaza = o.magaza;
  const kidemDonem = useMemo(() => (magaza && /^\d{4}-\d{2}-\d{2}$/.test(kidemGun) ? (resmiGirdiKur(magaza, kidemGun).donemler?.kidemTavan ?? null) : null), [magaza, kidemGun]);
  const tabloSatiri = tablolar.map((t) => (t.ad === "kidem-tavani" && t.var && kidemDonem && !kidemDonem.sonrasi ? { ...t, satir: `${t.satir}${donemSatiri(kidemDonem)}` } : t));
  // a line that only repeats the large figure is not drawn twice
  const kalemler = sonuc.ok ? (sonuc.sonuc.kalemler ?? []).filter((k) => k.deger !== sonuc.sonuc.buyuk) : [];
  const yazabilir = o.magaza !== null && o.profil !== null;
  const [kaynaklar,setKaynaklar]=useState<Record<string,string>>(() => senaryo.ilk?.kaynaklar ?? (aktar ? {} : dosyadan.kaynaklar));
  const kaynakMetni=gorunenAlanlar.flatMap(a=>kaynaklar[a.ad]?["\nKaynak · "+kaynaklar[a.ad]]:[]).join("");
  const esasMetin = sonuc.ok
    ? [
        `${tanim.ad} hesabı`,
        `Sonuç: ${sonuc.sonuc.buyuk}${sonuc.sonuc.alt ? ` (${sonuc.sonuc.alt})` : ""}`,
        ...(bordro ? ["Bordro yılı " + yil, ...(aylik ? aylik.map((v,i) => (i+1) + ". ay brüt asgari ücret " + v + " TL") : ["Asgari ücret elle girildi veya dönem etiketsiz eski tablodan alındı."])] : []),
        ...gorunenAlanlar.filter(a=>ham[a.ad]?.trim()).map(a=>a.etiket + " = " + ham[a.ad]),
        ...sonuc.uyarilar,
        ...sonuc.satirlar.map((s) => (s.kural ? `${s.ne} (${s.kural})` : s.ne)),
        `Dayanak: ${[...sonuc.dayanak, ...tabloSatiri.filter((t) => t.var).map((t) => t.satir)].join("; ")}`,
      ].join("\n")
    : "";

  const kuralNotu = useKuralNotu(tanim.grup);
  const metin=esasMetin+kaynakMetni + (kuralNotu ? "\n" + kuralNotu : "");

  async function kopyala() {
    try {
      await navigator.clipboard.writeText(metin);
      bildir({ metin: "Paragraf kopyalandı.", tur: "tamam" });
    } catch {
      bildir({ metin: "Kopyalanamadı. Metni seçip kopyalayın.", tur: "hata" });
    }
  }

  function alanCiz(a: Alan) {
    const id = `hg-${tanim.id}-${a.ad}`;
    const v = deger(a);
    if (tarihli && a.ad === "asgari") return <output id={id}>{v || "Dönem eksik"}</output>;
    if (a.tur === "para") return <ParaAlani id={id} deger={v} onDegis={(m) => yaz(a.ad, m)} />;
    if (a.tur === "tarih") return <TarihAlani id={id} deger={v} onDegis={(iso) => yaz(a.ad, iso)} simdi={simdi} />;
    if (a.tur === "secim") {
      return (
        <select id={id} className="select" value={v} onChange={(e) => yaz(a.ad, e.target.value)}>
          {(a.secenekler ?? []).map((s) => (
            <option key={s.deger} value={s.deger}>{s.etiket}</option>
          ))}
        </select>
      );
    }
    if (a.tur === "evet") {
      return (
        <select id={id} className="select" value={v === "evet" ? "evet" : "hayir"} onChange={(e) => yaz(a.ad, e.target.value)}>
          <option value="hayir">Hayır</option>
          <option value="evet">Evet</option>
        </select>
      );
    }
    if (a.tur === "liste") return <textarea id={id} className="textarea hg-metin" value={v} onChange={(e) => yaz(a.ad, e.target.value)} />;
    return <input id={id} className="input" inputMode={a.tur === "tam" ? "numeric" : a.tur === "sure" || a.tur === "kesir" ? "text" : "decimal"} autoComplete="off" value={v} onChange={(e) => yaz(a.ad, e.target.value)} />;
  }

  return (
    <>
    {senaryo.acik && <SenaryoOzeti alanlar={Object.fromEntries([...gorunenAlanlar.map(a=>[a.etiket,ham[a.ad] ?? ""]), ...(bordro ? [["Bordro yılı",yil]] : [])])} ad={senaryo.ad} sonuc={sonuc.ok ? [sonuc.sonuc.buyuk, sonuc.sonuc.alt].filter(Boolean).join(" · ") : (sonuc.metin || "Girdileri tamamlayın")} dokum={metin} />}
    {senaryo.etkin && (    <section className="hk-sayfa" aria-label={tanim.ad}>
      <div className="hk-ust">
        <HesapGeriBaglantisi dosyaNo={adresteDosya(location.hash)} onGeri={onGeri} />
        <div className="hg-baslik">
          <h3 className="hk-baslik">{tanim.ad}</h3>
          <OnayIsareti id={tanim.id} baslik="Ofis, çalışılmış bir örnekle doğrulayana kadar bu işaret kalır" />
        </div>
        <span className="small muted">{tanim.grup}</span>
      <span className="grow" />
      <HesapGecisi sonuca/>
      {!senaryo.acik && <SenaryoMenusu onBaslat={() => senaryo.baslat({ girdi,dokunuldu,yil,kaynaklar })} />}
      </div>
      <HesapBaglamiSeridi
        baglam={dosyadan}
        alanlar={tanim.alanlar}
        uygula={(ad, v, kaynak) => { yaz(ad, v); setKaynaklar((k) => ({ ...k, [ad]: kaynak })); }}
      />
      {aktar?.eskiSonuc ? <p className="small hk-eski-sonuc" role="status">Kayıtlı hesapta sonuç: {aktar.eskiSonuc}. Aşağıdaki sonuç bugünkü tablolarla hesaplandı; kayıt değişmedi.</p> : null}
      {tabloSatiri.length > 0 ? (
        <div className="hk-tablolar" role="group" aria-label="Kullanılan tablolar">
          {tabloSatiri.map((t) =>
            t.var ? (
              <p key={t.ad} className="hk-tablo small muted">{t.satir}{t.not ? ` · ${t.not}` : ""}</p>
            ) : (
              <p key={t.ad} className="hk-tablo hk-tablo-eksik small" role="status">
                {t.satir} · Resmî tablolar'dan yönetici girer <button type="button" className="btn link" onClick={onTablolar}>Resmî tablolar'ı aç</button>
              </p>
            ),
          )}
          {kidemDonem?.sonrasi ? <p className="hk-tablo hk-tablo-eksik small" role="status">{sonDonemMetni(kidemDonem)}</p> : null}
        </div>
      ) : null}
      <BekleyenOranUyarisi tablolar={[...new Set(tanim.alanlar.flatMap((a) => (a.tablo ? [a.tablo.ad] : [])))]} />
      {kuralNotu ? <p className="hk-uyari small" role="status">{kuralNotu}</p> : null}
      <div className="hk-iki">
        <FormKarti baslik="Bilgiler" etiket="Bilgiler">
            <HesapGirdileri alanlar={gorunenAlanlar} uygula={(ad,v,kaynak)=>{yaz(ad,v);setKaynaklar(k=>({...k,[ad]:kaynak}));}} />
          {bordro ? <FormSatiri etiket="Bordro yılı" htmlFor="bordro-yil"><input id="bordro-yil" className="input" value={yil} onChange={e=>{setYil(e.target.value);setGirdi(vergiAlanlariniTemizle);setKaynaklar(vergiAlanlariniTemizle);}} inputMode="numeric" maxLength={4} /></FormSatiri> : null}
          {gorunenAlanlar.map((a) => (
            <FormSatiri key={a.ad} etiket={a.etiket} htmlFor={`hg-${tanim.id}-${a.ad}`} not={kaynaklar[a.ad] ?? a.not}>
              {alanCiz(a)}
            </FormSatiri>
          ))}
        </FormKarti>
        <Bolum baslik="Sonuç">
          <div className="hk-son" aria-live="polite">
            {sonuc.ok ? (
              <>
                <p className="hk-buyuk num">{sonuc.sonuc.buyuk}</p>
                {sonuc.sonuc.alt ? <p className="small muted">{sonuc.sonuc.alt}</p> : null}
                {kalemler.length > 1 ? (
                  <dl className="hg-kalemler">
                    {kalemler.map((k) => (
                      <div key={k.ad} className="hg-kalem">
                        <dt>{k.ad}</dt>
                        <dd>{k.deger}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                <ol className="hk-adimlar">
                  {sonuc.satirlar.map((s, i) => (
                    <li key={`${i}-${s.ne}`}>
                      <span>
                        {s.ne}
                        {s.kural ? <span className="hg-kural">{s.kural}</span> : null}
                      </span>
                    </li>
                  ))}
                </ol>
                <ul className="hg-dayanak" aria-label="Dayanak">
                  {sonuc.dayanak.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                  {tabloSatiri.filter((t) => t.var).map((t) => (
                    <li key={t.ad}>{t.satir}</li>
                  ))}
                </ul>
                {sonuc.uyarilar.length ? (
                  <ul className="hg-uyarilar" aria-label="Dikkat edilecekler">
                    {sonuc.uyarilar.map((u) => (
                      <li key={u}>{u}</li>
                    ))}
                  </ul>
                ) : null}
                <div className="btn-row hk-eylem">
                  <button type="button" className="btn" onClick={() => void kopyala()}>Paragraf olarak kopyala</button>
                  <YazdirDugmesi baslik={`${tanim.ad} hesabı`} buyuk={sonuc.sonuc.buyuk} alt={sonuc.sonuc.alt} adimlar={sonuc.satirlar.map((s) => (s.kural ? `${s.ne} (${s.kural})` : s.ne))} dayanak={[...sonuc.dayanak, ...tabloSatiri.filter((t) => t.var).map((t) => t.satir)]} simdi={simdi} />
                  <HesapRaporu baslik={tanim.ad} metin={metin} simdi={simdi} />
                  {yazabilir ? <button type="button" className="btn primary" onClick={() => setKayitAcik(true)}>Dosyaya kaydet</button> : null}
                </div>
              </>
            ) : sonuc.eksikTablo ? (
              <p className="hk-bos" role="status">Bu hesap için {sonuc.eksikTablo} girilmemiş; yönetici Resmî tablolar'a girince burada sonuç görünür.</p>
            ) : dokunuldu ? (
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
            // the period of each dated table this calculation read goes with the note (no column added), so a later change of that period can be told
            const okumalar: Okuma[] = kidemDonem && !kidemDonem.sonrasi && /^\d{4}-\d{2}-\d{2}$/.test(kidemGun) ? [{ tablo: "kidem-tavani", gun: kidemGun, bas: kidemDonem.donem.bas, ...(kidemDonem.donem.bit ? { bit: kidemDonem.donem.bit } : {}) }] : [];
            const y = await komut.calistir("notEkle", { dosya, metin, tur: hesapTuru(okumalar) });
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
