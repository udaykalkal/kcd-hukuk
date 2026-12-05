import { useEffect, useRef, useState } from "react";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { belgeKlasoru } from "../../../servis/belgeDrive";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import { gunMetni } from "../../../cekirdek/tarih";
import { buroEkipGorunumu } from "../../../oturum/ayarVeri";
import { muvekkilMalisi } from "../../../oturum/maliVeri";
import { ofisFotografi } from "../../../oturum/ortak";
import { topluRaporPdf, type TopluRapor } from "../../../servis/muvekkilRaporu";
import { raporAdi, raporExcel, raporuDriveKaydet, RAPOR_MIME } from "../../../servis/muvekkilRaporuKaydet";
import { Pencere } from "../../ds";
import { useOturum, useSorgu } from "../../kancalar";
import { BekleyenYanit, YanitSatiri } from "../asistan/YanitKartlari";
import { BelgeSecici, type SeciliBelge } from "../belge/BelgeSecici";
import { kurusMetni } from "../mali/maliDurum";
import { ModelHataKarti } from "../ortak/ModelHataKarti";
import { goruntuAdi } from "./goruntuAdi";
import type { MuvekkilDosyasi } from "./MuvekkilVeri";
import { raporYazdirt } from "./raporModel";
import type { RaporBolumu } from "./raporTaslagi";
import { raporSorusu, raporYanitiCoz } from "./raporYazim";
import { topluDosyalar, type DosyaRaporu } from "./topluRapor";

type Ileti = { hata: boolean; metin: string; adres?: string } | null;
/** The "Asistanla yaz" under way: where it was asked ("" is the button above the files), the files it takes and the one being asked about. */
type Yazim = { yer: string; kayitlar: readonly string[]; sira: number; akan: string; basladi: number };
/** What the last "Asistanla yaz" ended with. `onceki`: the parts of each written file as they stood before it; `kalan`: the files a retry still takes. */
type Sonuc = { yer: string; onceki: Readonly<Record<string, RaporBolumu[]>>; kalan: readonly string[]; not: string; hata?: { kod: HataKodu; p?: Record<string, string> }; rol?: string; yedek?: boolean; sn?: number; okunan?: readonly string[] };

/** The file the page hands to the computer; nothing is stored on a server. */
function bilgisayaraKoy(ad: string, bayt: Uint8Array, mime: string): void {
  const url = URL.createObjectURL(new Blob([new Uint8Array(bayt)], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = ad;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

const avukatAdi = (x: string) => `Av. ${x.replace(/^Av\.?\s*/i, "")}`;

/**
 * "Müvekkil raporu" for all of a client's files (2.27), on the paper of the single file's report: tick the files, let the
 * assistant write them or write by hand, switch any part off, then take it as PDF or Excel or put both into "Raporlar" in
 * the client's folder. Office notes and tasks are never read into it; money is left out unless it is ticked.
 */
export function MuvekkilTopluRapor({ no, ad, yetkili, sorumlu, drive, dosyalar: kayitlar, okuma, gun, sonRapor, raporSayisi, onKapat }: { no: string; ad: string; yetkili: string; /** The short name of the client's lawyer, for the first signature. */ sorumlu: string; /** The client's Drive folder, "" when none. */ drive: string; dosyalar: readonly MuvekkilDosyasi[]; okuma: OfisIzgara | null; gun: string; /** The day of the last saved report, as shown; "" when none. */ sonRapor: string; raporSayisi: number; onKapat: () => void }) {
  const o = useOturum();
  const foto = useSorgu(ofisFotografi);
  const ekip = o.magaza ? buroEkipGorunumu(o.magaza).ekip : [];
  const avukatlar = ekip.filter((x) => x.aktif && x.ad && x.rol !== "Sekreter" && x.rol !== "Stajyer").map((x) => avukatAdi(x.ad));
  const bakiye = o.magaza ? (muvekkilMalisi(o.magaza, no, gun)?.masraf?.bakiye ?? 0) : 0;
  const isim = goruntuAdi(ad);
  const secenekler = [...(yetkili.trim() ? [`Sayın ${yetkili.trim()},`] : []), `Sayın ${isim},`, "Sayın Yetkili,"];

  // read once: what the lawyer rewrites is never replaced by a later read of the records
  const [dosyalar, setDosyalar] = useState(() => topluDosyalar({ okuma, foto, dosyalar: kayitlar, gun }));
  const [acik, setAcik] = useState(() => {
    const ilk = dosyalar.filter((d) => d.secili);
    return new Set(ilk.length <= 2 ? ilk.map((d) => d.kayit) : []);
  });
  const [hitap, setHitap] = useState(secenekler[0] as string);
  const [beklenen, setBeklenen] = useState("");
  const [paraAcik, setParaAcik] = useState(false);
  const [para, setPara] = useState(() => (bakiye < 0 ? `Masraf hesabınızda ${kurusMetni(-bakiye)} açık bulunmaktadır.` : ""));
  const [imza, setImza] = useState(() => {
    const kisi = ekip.find((x) => x.kisa === sorumlu)?.ad;
    return kisi ? avukatAdi(kisi) : "";
  });
  const [ileti, setIleti] = useState<Ileti>(null);
  const [calisiyor, setCalisiyor] = useState(false);
  const [yazan, setYazan] = useState<Yazim | null>(null);
  const [sonuc, setSonuc] = useState<Sonuc | null>(null);
  const durdurucu = useRef<AbortController | null>(null);
  // a closed window asks nothing more
  useEffect(() => () => durdurucu.current?.abort(), []);
  const [, setSaniye] = useState(0);
  const suruyor = yazan !== null;
  useEffect(() => {
    if (!suruyor) return;
    const t = setInterval(() => setSaniye((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [suruyor]);
  // what "Asistanla yaz" reads besides the file's own parts: only what the lawyer ticked, per file
  const [belgeler, setBelgeler] = useState<Record<string, SeciliBelge[]>>({});
  const [secici, setSecici] = useState<string | null>(null);

  const secili = dosyalar.filter((d) => d.secili);
  const mesgul = calisiyor || yazan !== null;
  const kapali = secili.length === 0 || mesgul;
  const kaydedebilir = drive.trim() !== "" && o.magaza !== null && o.profil !== null;
  const rapor = (): TopluRapor => ({ muvekkil: isim, hitap, bugunMetni: gunMetni(gun), dosyalar: secili, beklenen, para: paraAcik ? para : "", imza });
  const degis = (kayit: string, y: (d: DosyaRaporu) => DosyaRaporu) => setDosyalar((l) => l.map((d) => (d.kayit === kayit ? y(d) : d)));
  const ac = (kayit: string, evet: boolean) => setAcik((s) => {
    const y = new Set(s);
    if (evet) y.add(kayit);
    else y.delete(kayit);
    return y;
  });

  /** One question per file, one after the other: its own parts and heading go, nothing of the other files. */
  async function asistanlaYaz(yer: string, kayitlar: readonly string[], eski: Readonly<Record<string, RaporBolumu[]>> = {}) {
    const kes = new AbortController();
    durdurucu.current = kes;
    const basladi = Date.now();
    const onceki: Record<string, RaporBolumu[]> = { ...eski };
    const okunan: string[] = [];
    let rol = "";
    let yedek = false;
    setSonuc(null);
    const bitti = (x: Omit<Sonuc, "yer" | "onceki" | "kalan">, kalan: readonly string[] = []) => {
      durdurucu.current = null;
      setYazan(null);
      setSonuc({ yer, onceki, kalan, ...x });
    };
    for (const [sira, kayit] of kayitlar.entries()) {
      const d = dosyalar.find((x) => x.kayit === kayit);
      if (!d) continue;
      setYazan({ yer, kayitlar, sira, akan: "", basladi });
      const y = await raporYazdirt(o, gun)(raporSorusu(d.bolumler, d.kunye.filter(([k]) => k !== "Referansımız")), { parca: (p) => setYazan((s) => (s ? { ...s, akan: s.akan + p } : s)), sinyal: kes.signal, belgeler: belgeler[kayit] ?? [] });
      const yazilan = Object.keys(onceki).join(", ");
      if (kes.signal.aborted) return bitti({ not: yazilan ? `Durduruldu. Yazılan: ${yazilan}. Öbür metinler değişmedi.` : "Durduruldu. Metin değişmedi." });
      // with several files, what went wrong is said with the file's number and with what already stands written
      const hangi = kayitlar.length > 1 || yazilan ? `${kayit}: ` : "";
      const duran = yazilan ? ` Yazılan dosyalar duruyor: ${yazilan}.` : "";
      const kalan = kayitlar.slice(sira);
      if ("hata" in y) return bitti(y.kod ? { not: hangi ? `${hangi}yazılamadı.${duran}` : "", hata: { kod: y.kod, ...(y.p ? { p: y.p } : {}) } } : { not: `${hangi}${y.hata}${duran}` }, kalan);
      const yeni = raporYanitiCoz(y.metin);
      if (Object.keys(yeni).length === 0) return bitti({ not: `${hangi}Yanıt bölümlere ayrılamadı. Yeniden deneyin.${duran}` }, kalan);
      onceki[kayit] ??= d.bolumler;
      degis(kayit, (x) => ({ ...x, bolumler: x.bolumler.map((b) => (yeni[b.id] ? { ...b, metin: yeni[b.id] as string, acik: true } : b)) }));
      ac(kayit, true);
      okunan.push(...(y.okunan ?? []));
      rol = y.rol ?? "";
      yedek ||= y.yedek === true;
    }
    bitti({ not: "Asistan yazdı. Her bölümü okuyup düzeltin; gönderilen metinden siz sorumlusunuz.", rol, yedek, okunan, sn: Math.max(0, Math.round((Date.now() - basladi) / 1000)) });
  }
  const geriAl = (yer: string) => {
    if (sonuc?.yer !== yer || Object.keys(sonuc.onceki).length === 0) return null;
    const eski = sonuc.onceki;
    return <button type="button" className="btn ghost sm" onClick={() => { setDosyalar((l) => l.map((d) => (eski[d.kayit] ? { ...d, bolumler: eski[d.kayit] as RaporBolumu[] } : d))); setSonuc(null); }}>Önceki metne dön</button>;
  };
  /** What an "Asistanla yaz" shows while it runs and when it ends, at the place it was asked. */
  const asistanDurumu = (yer: string) => (
    <>
      {yazan?.yer === yer ? (
        <>
          {yazan.kayitlar.length > 1 ? <p className="small" role="status">Dosya {yazan.sira + 1} / {yazan.kayitlar.length}: {yazan.kayitlar[yazan.sira]}</p> : null}
          <BekleyenYanit akan={yazan.akan} dusunuyor={false} gecen={Math.round((Date.now() - yazan.basladi) / 1000)} onDurdur={() => durdurucu.current?.abort()} />
        </>
      ) : null}
      {sonuc?.yer === yer && sonuc.hata ? <ModelHataKarti kod={sonuc.hata.kod} p={sonuc.hata.p} onYeniden={() => void asistanlaYaz(yer, sonuc.kalan, sonuc.onceki)} /> : null}
      {sonuc?.yer === yer && sonuc.not ? <p className="small" role="status">{sonuc.not}</p> : null}
      {sonuc?.yer === yer && sonuc.rol !== undefined ? <YanitSatiri okunan={[...(sonuc.okunan ?? [])]} rol={sonuc.rol} yedek={sonuc.yedek === true} sn={sonuc.sn ?? 0} bos="Yalnız raporun kendi bilgileri gitti" /> : null}
    </>
  );

  async function calistir(is: () => Promise<Ileti>) {
    setCalisiyor(true);
    setIleti({ hata: false, metin: "Hazırlanıyor…" });
    try {
      setIleti(await is());
    } finally {
      setCalisiyor(false);
    }
  }
  const pdfIndir = () => calistir(async () => {
    const r = rapor();
    const p = await o.islem.belgePdf(topluRaporPdf(r));
    if (!p.ok) return { hata: true, metin: `PDF yapılamadı. ${hataMetni(p.kod, p.p ?? {})}` };
    bilgisayaraKoy(raporAdi(r, gun, raporSayisi + 1, "pdf"), p.deger, RAPOR_MIME.pdf);
    return null;
  });
  const excelIndir = () => {
    const r = rapor();
    bilgisayaraKoy(raporAdi(r, gun, raporSayisi + 1, "xlsx"), raporExcel(r), RAPOR_MIME.xlsx);
    setIleti(null);
  };
  const kaydet = () => calistir(async () => {
    const y = await raporuDriveKaydet({ oturum: o.islem, rapor: rapor(), muvekkilNo: no, ust: drive, gun, surum: raporSayisi + 1 });
    if (!y.ok) return { hata: true, metin: `${y.p?.konan ? `Yarım kaldı: ${y.p.konan} Raporlar klasörüne kondu, Excel konamadı.` : "Kaydedilmedi."} ${hataMetni(y.kod, y.p ?? {})}` };
    return { hata: !y.deger.notYazildi, metin: `Drive’a kaydedildi: Raporlar klasöründe PDF ve Excel.${y.deger.notYazildi ? "" : " Müvekkil notu yazılamadı."}`, adres: y.deger.adres };
  });

  return (
    <Pencere baslik="Müvekkil raporu" altBaslik={[isim, sonRapor ? `son rapor ${sonRapor}` : ""].filter(Boolean).join(" · ")} onKapat={onKapat} boyut="L" disKapatir={false}>
      <form aria-label="Müvekkil raporu" onSubmit={(e) => { e.preventDefault(); void (kaydedebilir ? kaydet() : pdfIndir()); }}>
        <label className="small" htmlFor="tr-hitap">Kime (hitap)</label>
        <input id="tr-hitap" className="input" value={hitap} onChange={(e) => setHitap(e.target.value)} />
        <div className="mr-sira" role="group" aria-label="Hitap seçenekleri">
          {secenekler.filter((x) => x !== hitap).slice(0, 1).map((x) => <button key={x} type="button" className="btn link" onClick={() => setHitap(x)}>{x.replace(/,$/, "")}</button>)}
        </div>
        <p className="small muted">İşaretli dosyalar rapora girer. Göndermeden önce her bölümü okuyun; kapalı ya da boş bölüm yazılmaz. İç notlar ve görevler rapora girmez.</p>
        {o.modelli ? (
          <div className="mr-sira">
            <button type="button" className="btn" disabled={kapali} onClick={() => void asistanlaYaz("", secili.map((d) => d.kayit))}>Asistanla yaz</button>
            {geriAl("")}
          </div>
        ) : null}
        {asistanDurumu("")}
        {dosyalar.map((d) => (
          <div key={d.kayit} className="mr-dosya">
            <div className="mr-dosya-ust">
              <label className="mr-dosya-ad">
                <input type="checkbox" checked={d.secili} disabled={yazan?.kayitlar.includes(d.kayit) === true} onChange={(e) => { const evet = e.target.checked; degis(d.kayit, (x) => ({ ...x, secili: evet })); if (!evet) ac(d.kayit, false); }} />
                <span>{d.baslik} <span className="small muted">{[d.baslik === d.kayit ? "" : d.kayit, d.kapali ? "kapalı" : ""].filter(Boolean).join(" · ")}</span></span>
              </label>
              {d.secili ? <button type="button" className="btn link" aria-expanded={acik.has(d.kayit)} aria-label={`${acik.has(d.kayit) ? "Metni gizle" : "Metni düzenle"}: ${d.kayit}`} onClick={() => ac(d.kayit, !acik.has(d.kayit))}>{acik.has(d.kayit) ? "Metni gizle" : "Metni düzenle"}</button> : null}
            </div>
            {d.secili && acik.has(d.kayit) ? (
              <div className="mr-dosya-ic">
                {d.bolumler.map((b) => {
                  // a file the assistant is writing is held still, so nothing typed is overwritten
                  const tutulan = yazan?.kayitlar.includes(d.kayit) === true;
                  const bolum = (y: Partial<RaporBolumu>) => degis(d.kayit, (x) => ({ ...x, bolumler: x.bolumler.map((z) => (z.id === b.id ? { ...z, ...y } : z)) }));
                  return (
                    <div key={b.id} className="mr-alan">
                      <label className="small"><input type="checkbox" checked={b.acik} disabled={tutulan} aria-label={`Rapora girsin: ${d.kayit} · ${b.baslik}`} onChange={(e) => bolum({ acik: e.target.checked })} /> {b.baslik}</label>
                      {b.acik ? <textarea className="textarea" aria-label={`${d.kayit} · ${b.baslik}`} readOnly={tutulan} rows={Math.min(8, Math.max(2, b.metin.split("\n").length + 1))} value={b.metin} onChange={(e) => bolum({ metin: e.target.value })} /> : null}
                    </div>
                  );
                })}
                {o.modelli ? (
                  <div className="mr-sira">
                    {/* with one file ticked, the button above the files already is this */}
                    {secili.length > 1 ? <button type="button" className="btn sm" disabled={mesgul} aria-label={`Yalnız bu dosyayı yaz: ${d.kayit}`} onClick={() => void asistanlaYaz(d.kayit, [d.kayit])}>Yalnız bu dosyayı yaz</button> : null}
                    <button type="button" className="btn ghost sm" disabled={mesgul} aria-label={`Belge seç: ${d.kayit}`} onClick={() => setSecici(d.kayit)}>Belge seç</button>
                    {(belgeler[d.kayit] ?? []).map((b) => (
                      <button key={b.id} type="button" className="chip mr-belge" disabled={mesgul} aria-label={`Okunacaklardan çıkar: ${b.ad}`} onClick={() => setBelgeler((x) => ({ ...x, [d.kayit]: (x[d.kayit] ?? []).filter((y) => y.id !== b.id) }))}>{b.ad} <span aria-hidden="true">×</span></button>
                    ))}
                    {geriAl(d.kayit)}
                  </div>
                ) : null}
                {asistanDurumu(d.kayit)}
              </div>
            ) : null}
          </div>
        ))}
        <label className="small mr-alan">
          Sizden Beklenenler (isteğe bağlı; maddeleri alt alta yazın)
          <textarea className="textarea" aria-label="Sizden Beklenenler" rows={2} value={beklenen} onChange={(e) => setBeklenen(e.target.value)} />
        </label>
        <label className="small"><input type="checkbox" checked={paraAcik} onChange={(e) => setParaAcik(e.target.checked)} /> Masraf Durumu</label>
        {paraAcik ? <textarea className="textarea" aria-label="Masraf metni" rows={2} value={para} onChange={(e) => setPara(e.target.value)} /> : null}
        <label className="small mr-alan">
          İmza (“Saygılarımızla” altına; boş bırakılabilir)
          <textarea className="textarea" aria-label="İmza" rows={2} value={imza} onChange={(e) => setImza(e.target.value)} />
        </label>
        {avukatlar.length > 0 ? (
          <div className="mr-sira" role="group" aria-label="İmza seçenekleri">
            {avukatlar.map((x) => <button key={x} type="button" className="btn ghost sm" aria-pressed={imza === x} onClick={() => setImza(x)}>{x}</button>)}
          </div>
        ) : null}
        {drive.trim() === "" ? <p className="small muted">Müvekkilin Drive klasörü bağlı değil; rapor bilgisayara indirilir.</p> : null}
        <div className="btn-row">
          {/* beside the buttons, which stay in sight: what a save ended with is never below the fold */}
          {ileti ? <p className="small mr-ileti" role={ileti.hata ? "alert" : "status"}>{ileti.metin}{ileti.adres ? <> <a href={ileti.adres} target="_blank" rel="noreferrer">Klasörü aç</a></> : null}</p> : null}
          <button type="submit" className="btn primary" disabled={kapali}>{kaydedebilir ? "Drive’a kaydet" : "PDF indir"}</button>
          {kaydedebilir ? <button type="button" className="btn" disabled={kapali} onClick={() => void pdfIndir()}>PDF indir</button> : null}
          <button type="button" className="btn" disabled={kapali} onClick={excelIndir}>Excel indir</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
      {secici ? <BelgeSecici baslik={`Asistanın okuyacağı belgeler: ${secici}`} secili={belgeler[secici] ?? []} onDegis={(y) => setBelgeler((x) => ({ ...x, [secici]: y }))} onKapat={() => setSecici(null)} {...(o.magaza && belgeKlasoru(o.magaza, secici) ? { baslangic: belgeKlasoru(o.magaza, secici) } : {})} /> : null}
    </Pencere>
  );
}
