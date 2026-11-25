import { useMemo, useState } from "react";
import { type Birim, kuralBul, SURE_KURALLARI, type TebligTuru } from "../../../cekirdek/sure";
import { gunEkle } from "../../../cekirdek/sure";
import { bugun, gunMetni } from "../../../cekirdek/tarih";
import { useKomut, useOturum } from "../../kancalar";
import { TakvimSecimi, takvimBaslangici, takvimIstegi } from "../ortak/TakvimSecimi";
import { DosyayaKaydet } from "./DosyayaKaydet";
import { kuralGruplari, sureHesabi } from "./sureHesabi";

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
export function SureSayfa({ simdi }: { simdi: Date }) {
  const o = useOturum();
  const komut = useKomut();
  const [ara, setAra] = useState("");
  const [secili, setSecili] = useState(SURE_KURALLARI[0]?.id ?? "");
  const [teblig, setTeblig] = useState<TebligTuru>("uets");
  const [gun, setGun] = useState("");
  const [n, setN] = useState("");
  const [birim, setBirim] = useState<Birim>("gun");
  const [ivedi, setIvedi] = useState(false);
  const [tutuklu, setTutuklu] = useState(false);
  const [kayitAcik, setKayitAcik] = useState(false);
  const [takvim, setTakvim] = useState(() => takvimBaslangici("sure"));
  const [not, setNot] = useState("");
  const [kopya, setKopya] = useState("");
  const bugunIso = bugun(simdi);
  const gruplar = useMemo(() => kuralGruplari(ara), [ara]);
  // a rule the search filtered out is not the one calculated
  const kuralId = gruplar.some((g) => g.kurallar.some((k) => k.id === secili)) ? secili : (gruplar[0]?.kurallar[0]?.id ?? "");
  const kural = kuralBul(kuralId);
  const h = sureHesabi({ kuralId, tebligat: teblig, gun, n, birim, ivedi, tutuklu }, bugunIso);
  const yazabilir = o.magaza !== null && o.profil !== null;
  const paragraf = h.durum === "tamam" && kural ? [`${kural.ad} süresi`, `Son gün: ${h.son}`, `Kanuni son gün: ${h.kanuni}`, ...h.adimlar, `Dayanak: ${kural.dayanak}`].join("\n") : "";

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
    <section className="hk-sayfa" aria-label="Süre hesabı">
      <div className="hk-ust">
        <h3 className="hk-baslik">Süre hesabı</h3>
        <span className="small muted">Usul ve genel</span>
      </div>
      <div className="hk-iki">
        <div className="card hk-girdi">
          <div className="card-h"><h4 className="card-t">Bilgiler</h4></div>
          <div className="card-b">
            <div className="sh-form">
              <div className="field">
                <label htmlFor="sh-ara">Kural ara</label>
                <input className="input" id="sh-ara" type="search" placeholder="ör. istinaf, itiraz, İİK" autoComplete="off" value={ara} onChange={(e) => setAra(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="sh-tip">Süre</label>
                <select className="select" id="sh-tip" value={kuralId} disabled={gruplar.length === 0} onChange={(e) => degis(() => setSecili(e.target.value))}>
                  {gruplar.map((g) => (
                    <optgroup key={g.kanun} label={g.kanun}>
                      {g.kurallar.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
                    </optgroup>
                  ))}
                </select>
                {gruplar.length === 0 ? <span className="small muted">Eşleşen kural yok.</span> : null}
              </div>
              <div className="field">
                <label htmlFor="sh-tur">Tebliğ türü</label>
                <select className="select" id="sh-tur" value={teblig} onChange={(e) => degis(() => setTeblig(e.target.value as TebligTuru))}>
                  {TEBLIG.map((t) => <option key={t.id} value={t.id}>{t.ad}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="sh-gun">{teblig === "uets" ? "Ulaşma günü" : "Tebliğ günü"}</label>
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
              </div>
              {kural?.n === null ? (
                <>
                  <div className="field">
                    <label htmlFor="sh-n">Belgede yazan süre</label>
                    <input className="input" id="sh-n" inputMode="numeric" value={n} onChange={(e) => degis(() => setN(e.target.value))} />
                  </div>
                  <div className="field">
                    <label htmlFor="sh-birim">Birim</label>
                    <select className="select" id="sh-birim" value={birim} onChange={(e) => degis(() => setBirim(e.target.value as Birim))}>
                      {BIRIM.map((b) => <option key={b.id} value={b.id}>{b.ad}</option>)}
                    </select>
                  </div>
                </>
              ) : null}
              <div className="field hk-secenek">
                <label className="dy-onay" htmlFor="sh-ivedi"><input id="sh-ivedi" type="checkbox" checked={ivedi} onChange={(e) => degis(() => setIvedi(e.target.checked))} /> Adli tatilde görülen iş</label>
                <label className="dy-onay" htmlFor="sh-tutuklu"><input id="sh-tutuklu" type="checkbox" checked={tutuklu} onChange={(e) => degis(() => setTutuklu(e.target.checked))} /> Tutuklu</label>
              </div>
            </div>
          </div>
        </div>
        <div className="card hk-sonuc" aria-live="polite">
          <div className="card-h"><h4 className="card-t">Sonuç</h4></div>
          <div className="card-b">
            {h.durum === "tamam" && kural ? (
              <>
                <span className="eyebrow">Son gün</span>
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
            ) : (
              <p className="hk-bos muted">Günü yazın ya da Bugün'e basın; son gün ve hesabı burada görünür.</p>
            )}
          </div>
        </div>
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
            const tamam = y !== null && y.yanit.durum !== "reddedildi";
            if (tamam) setNot(`${dosya} dosyasına süre olarak kaydedildi.`);
            return tamam;
          }}
        />
      ) : null}
    </section>
  );
}
