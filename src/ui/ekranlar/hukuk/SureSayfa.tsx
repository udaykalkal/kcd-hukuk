import { SenaryoKiyasi, SenaryoOzeti, type Senaryo } from "./SenaryoKiyasi";
import { HesapGecisi } from "./HesapGecisi";
import { useKuralNotu } from "./KuralIncelemeleri";
import { useMemo, useState } from "react";
import { type Birim, gunEtiketi, kuralBul, SURE_KURALLARI, type TebligTuru } from "../../../cekirdek/sure";
import { gunEkle } from "../../../cekirdek/sure";
import { bugun, gunMetni } from "../../../cekirdek/tarih";
import { Anahtar, Bolum, FormKarti, FormSatiri } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { TakvimSecimi, takvimBaslangici, takvimIstegi } from "../ortak/TakvimSecimi";
import { useTebligTuru } from "../ortak/useTebligTuru";
import { DosyayaKaydet } from "./DosyayaKaydet";
import { kuralGruplari, sureHesabi } from "./sureHesabi";
import { alindi, kaydedildi } from "../../../oturum/kayitSonucu";

const TEBLIG: { id: TebligTuru; ad: string }[] = [
  { id: "uets", ad: "Elektronik (UETS)" },
  { id: "fiziki", ad: "Fiziki" },
  { id: "tefhim", ad: "Tefhim (duruşmada)" },
  { id: "muhtar", ad: "Muhtara / kapıya yapıştırma" },
];

const BIRIM: { id: Birim; ad: string }[] = [
  { id: "gun", ad: "gün" },
  { id: "hafta", ad: "hafta" },
  { id: "ay", ad: "ay" },
  { id: "yil", ad: "yıl" },
  { id: "isgunu", ad: "iş günü" },
];

/** Hukuk › Süre hesabı: the rule picked from a list grouped by law, the day typed, the last day and its arithmetic. */
type SenaryoGirdisi = { ara: string; secili: string; gun: string; n: string; birim: Birim; ivedi: boolean; tutuklu: boolean; teblig: TebligTuru | "" };
type SayfaOzellikleri = { simdi: Date };

export function SureSayfa(props: SayfaOzellikleri) {
  return <SenaryoKiyasi<SenaryoGirdisi>>{senaryo =>
    <SenaryoFormu key={senaryo.ad} {...props} senaryo={senaryo} />
  }</SenaryoKiyasi>;
}

function SenaryoFormu({ simdi, senaryo }: SayfaOzellikleri & { senaryo: Senaryo<SenaryoGirdisi> }) {
  const o = useOturum();
  const komut = useKomut();
  const [ara, setAra] = useState(() => senaryo.ilk?.ara ?? "");
  const [secili, setSecili] = useState(() => senaryo.ilk?.secili ?? SURE_KURALLARI[0]?.id ?? "");
  const [gun, setGun] = useState(() => senaryo.ilk?.gun ?? "");
  const [n, setN] = useState(() => senaryo.ilk?.n ?? "");
  const [birim, setBirim] = useState<Birim>(() => senaryo.ilk?.birim ?? "gun");
  const [ivedi, setIvedi] = useState(() => senaryo.ilk?.ivedi ?? false);
  const [tutuklu, setTutuklu] = useState(() => senaryo.ilk?.tutuklu ?? false);
  const [kayitAcik, setKayitAcik] = useState(false);
  const [takvim, setTakvim] = useState(() => takvimBaslangici("sure"));
  const [not, setNot] = useState("");
  const [kopya, setKopya] = useState("");
  const bugunIso = bugun(simdi);
  const gruplar = useMemo(() => kuralGruplari(ara), [ara]);
  // a rule the search filtered out is not the one calculated
  const kuralId = gruplar.some((g) => g.kurallar.some((k) => k.id === secili)) ? secili : (gruplar[0]?.kurallar[0]?.id ?? "");
  const kural = kuralBul(kuralId);
  const { tur: teblig, secim: tebligSecim, eksik: tebligEksik, sec: setTeblig } = useTebligTuru(kural, senaryo.ilk?.teblig);
  // 2.15: no way of service is chosen for the lawyer; until one is picked the day is not calculated
  const h = sureHesabi({ kuralId, tebligat: teblig, gun: tebligEksik ? "" : gun, n, birim, ivedi, tutuklu }, bugunIso);
  const yazabilir = o.magaza !== null && o.profil !== null;
  const kuralNotu = useKuralNotu("Usul ve genel");
  const paragraf = h.durum === "tamam" && kural ? [`${kural.ad} süresi`, `Ofis içi güvenli gün: ${h.son}`, `Kanuni son gün: ${h.kanuni}`, ...h.adimlar, `Dayanak: ${kural.dayanak}` , ...(kuralNotu ? [kuralNotu] : [])].join("\n") : "";

  const degis = (f: () => void) => {
    f();
    setNot("");
    setKopya("");
  };

  async function kopyala() {
    try {
      await navigator.clipboard.writeText(paragraf);
      setKopya("Paragraf kopyalandı.");
    } catch {
      setKopya("Kopyalanamadı. Metni seçip kopyalayın.");
    }
  }

  return (
    <>
    {senaryo.acik && <SenaryoOzeti alanlar={{Kural:kural?.ad ?? "", Tebligat:tebligSecim, Gün:gun, Miktar:n, Birim:birim, "Adli tatilde görülen iş":ivedi ? "Evet" : "Hayır", Tutuklu:tutuklu ? "Evet" : "Hayır"}} ad={senaryo.ad} sonuc={h.durum === "tamam" ? "Güvenli gün " + h.son + " · Kanuni gün " + h.kanuni : (h.durum === "hata" ? h.metin : (tebligEksik ? "Tebliğ türünü seçin." : "Günü girin"))} dokum={paragraf} />}
    {senaryo.etkin && (    <section className="hk-sayfa" aria-label="Süre hesabı">
      <div className="hk-ust">
        <h3 className="hk-baslik">Süre hesabı</h3>
        <span className="small muted">Usul ve genel</span>
      {!senaryo.acik && <button type="button" className="btn sm" onClick={() => senaryo.baslat({ ara,secili,gun,n,birim,ivedi,tutuklu,teblig:tebligSecim })}>İki senaryoyu karşılaştır</button>}
      <HesapGecisi sonuca/>
      </div>
      {kuralNotu ? <p className="hk-uyari small" role="status">{kuralNotu}</p> : null}
      <div className="hk-iki">
        <FormKarti baslik="Bilgiler" etiket="Bilgiler">
          <FormSatiri etiket="Kural ara" htmlFor="sh-ara">
            <input className="input" id="sh-ara" type="search" placeholder="ör. istinaf, itiraz, İİK" autoComplete="off" value={ara} onChange={(e) => setAra(e.target.value)} />
          </FormSatiri>
          <FormSatiri etiket="Süre" htmlFor="sh-tip" not={gruplar.length === 0 ? "Eşleşen kural yok." : undefined}>
            <select className="select" id="sh-tip" value={kuralId} disabled={gruplar.length === 0} onChange={(e) => degis(() => setSecili(e.target.value))}>
              {gruplar.map((g) => (
                <optgroup key={g.kanun} label={g.kanun}>
                  {g.kurallar.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
                </optgroup>
              ))}
            </select>
          </FormSatiri>
          {kural?.baslar === "baska" ? null : (
            <FormSatiri etiket="Tebliğ türü" htmlFor="sh-tur">
              <select className="select" id="sh-tur" value={tebligSecim} onChange={(e) => e.target.value && degis(() => setTeblig(e.target.value as TebligTuru))}>
                {tebligSecim === "" ? <option value="">Seçin</option> : null}
                {TEBLIG.map((t) => <option key={t.id} value={t.id}>{t.ad}</option>)}
              </select>
            </FormSatiri>
          )}
          <FormSatiri etiket={gunEtiketi(kural, teblig)} htmlFor="sh-gun">
            <div className="hk-gun">
              <input
                className="input num"
                id="sh-gun"
                placeholder="GG.AA.YYYY" // katman: baslik-degil
                inputMode="numeric"
                autoComplete="off"
                value={gun}
                onChange={(e) => degis(() => setGun(e.target.value))}
              />
              <button type="button" className="btn sm" onClick={() => degis(() => setGun(gunMetni(bugunIso)))}>Bugün</button>
              <button type="button" className="btn sm" onClick={() => degis(() => setGun(gunMetni(gunEkle(bugunIso, -1))))}>Dün</button>
            </div>
          </FormSatiri>
          {kural?.n === null ? (
            <>
              <FormSatiri etiket="Belgede yazan süre" htmlFor="sh-n">
                <input className="input" id="sh-n" inputMode="numeric" value={n} onChange={(e) => degis(() => setN(e.target.value))} />
              </FormSatiri>
              <FormSatiri etiket="Birim" htmlFor="sh-birim">
                <select className="select" id="sh-birim" value={birim} onChange={(e) => degis(() => setBirim(e.target.value as Birim))}>
                  {BIRIM.map((b) => <option key={b.id} value={b.id}>{b.ad}</option>)}
                </select>
              </FormSatiri>
            </>
          ) : null}
          <FormSatiri><Anahtar etiket="Adli tatilde görülen iş" acik={ivedi} onDegis={(v) => degis(() => setIvedi(v))} /></FormSatiri>
          <FormSatiri><Anahtar etiket="Tutuklu" acik={tutuklu} onDegis={(v) => degis(() => setTutuklu(v))} /></FormSatiri>
        </FormKarti>
        <Bolum baslik="Sonuç">
          <div className="hk-son" aria-live="polite">
            {h.durum === "tamam" && kural ? (
              <>
                <span className="eyebrow">{h.kanuni === h.son ? "Kanuni son gün" : "Ofis içi güvenli gün"}</span>
                <p className="hk-buyuk num">{h.son}</p>
                <p className="small muted">{h.kanuni === h.son ? "Kanuni son gün aynı" : `Kanuni son gün ${h.kanuni}`}{h.tartismali ? ` · tartışmalı okuma ${h.tartismali}` : ""}</p>
                <ol className="hk-adimlar">
                  {h.adimlar.map((a, i) => <li key={`${i}-${a}`}>{a}</li>)}
                </ol>
                {kural.uyari ? <p className="small">{kural.uyari}</p> : null}
                {h.uyarilar.map((u) => <p key={u} className="small">{u}</p>)}
                <p className="small muted">Dayanak: {kural.dayanak}</p>
                <div className="btn-row hk-eylem">
                  <button type="button" className="btn" onClick={() => void kopyala()}>Paragraf olarak kopyala</button>
                  {yazabilir ? <button type="button" className="btn primary" onClick={() => setKayitAcik(true)}>Dosyaya kaydet</button> : null}
                </div>
                {not || kopya ? <p className="small muted" role="status">{not || kopya}</p> : null}
              </>
            ) : h.durum === "hata" ? (
              <p className="err" role="status">{h.metin}</p>
            ) : tebligEksik ? (
              <p className="hk-bos muted">Tebliğ türünü seçin.</p>
            ) : (
              <p className="hk-bos muted">Günü yazın ya da Bugün'e basın; son gün ve hesabı burada görünür.</p>
            )}
          </div>
          <HesapGecisi/>
        </Bolum>
      </div>
      {kayitAcik && h.girdi ? (
        <DosyayaKaydet
          baslik="Dosyaya kaydet"
          bugun={bugunIso}
          onKapat={() => setKayitAcik(false)}
          ek={(dosya) => <TakvimSecimi tur="sure" dosya={dosya} gun="x" sorumlu={o.profil?.kisa ?? ""} deger={takvim} onDegis={setTakvim} />}
          kaydet={async (dosya) => {
            if (!h.girdi) return false;
            const y = await komut.calistir("sureBelirle", { kaynak: "uygulama", dosya, ...h.girdi, takvim: takvimIstegi("sure", takvim, true) as string });
            const tamam = alindi(y);
            if (tamam) setNot(kaydedildi(y) ? `${dosya} dosyasına süre olarak kaydedildi.` : `${dosya} dosyasına henüz kaydedilmedi: Yazılmayı bekleyenler listesinde.`);
            return tamam;
          }}
        />
      ) : null}
    </section>)}
    </>
  );
}
