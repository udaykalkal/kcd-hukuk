import { useRef, useState } from "react";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { belgeKlasoru } from "../../../servis/belgeDrive";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import { gunMetni } from "../../../cekirdek/tarih";
import { buroEkipGorunumu } from "../../../oturum/ayarVeri";
import { muvekkilMalisi } from "../../../oturum/maliVeri";
import { ofisFotografi } from "../../../oturum/ortak";
import type { TopluRapor } from "../../../servis/muvekkilRaporu";
import { raporAdi, raporExcel, raporPdfSatirlari, raporuDriveKaydet, RAPOR_MIME } from "../../../servis/muvekkilRaporuKaydet";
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
/** What the last "Asistanla yaz" of one file ended with. */
type Sonuc = { kayit: string; onceki: RaporBolumu[] | null; not: string; hata?: { kod: HataKodu; p?: Record<string, string> }; rol?: string; yedek?: boolean; sn?: number; okunan?: readonly string[] };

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
 * "Müvekkil raporu" for all of a client's files (2.27), on the office letterhead: tick the files, read and rewrite every
 * part, then take it as PDF or Excel or put both into "Raporlar" in the client's folder. Office notes and tasks are never
 * read into it; money is left out unless it is ticked.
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
  const [yazan, setYazan] = useState<{ kayit: string; akan: string; basladi: number } | null>(null);
  const [sonuc, setSonuc] = useState<Sonuc | null>(null);
  const durdurucu = useRef<AbortController | null>(null);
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

  async function asistanlaYaz(d: DosyaRaporu) {
    const kes = new AbortController();
    durdurucu.current = kes;
    const basladi = Date.now();
    setSonuc(null);
    setYazan({ kayit: d.kayit, akan: "", basladi });
    // one file per question: its own parts and heading go, nothing of the other files
    const y = await raporYazdirt(o, gun)(raporSorusu(d.bolumler, d.kunye.filter(([k]) => k !== "Referansımız")), { parca: (p) => setYazan((s) => (s ? { ...s, akan: s.akan + p } : s)), sinyal: kes.signal, belgeler: belgeler[d.kayit] ?? [] });
    durdurucu.current = null;
    setYazan(null);
    const bitti = (x: Omit<Sonuc, "kayit">) => setSonuc({ kayit: d.kayit, ...x });
    if (kes.signal.aborted) return bitti({ onceki: null, not: "Durduruldu. Metin değişmedi." });
    if ("hata" in y) return bitti({ onceki: null, not: y.kod ? "" : y.hata, ...(y.kod ? { hata: { kod: y.kod, ...(y.p ? { p: y.p } : {}) } } : {}) });
    const yeni = raporYanitiCoz(y.metin);
    if (Object.keys(yeni).length === 0) return bitti({ onceki: null, not: "Yanıt bölümlere ayrılamadı. Yeniden deneyin." });
    degis(d.kayit, (x) => ({ ...x, bolumler: x.bolumler.map((b) => (yeni[b.id] ? { ...b, metin: yeni[b.id] as string } : b)) }));
    bitti({ onceki: d.bolumler, not: "Asistan yazdı. Her bölümü okuyup düzeltin; gönderilen metinden siz sorumlusunuz.", rol: y.rol ?? "", yedek: y.yedek === true, sn: Math.max(0, Math.round((Date.now() - basladi) / 1000)), okunan: y.okunan ?? [] });
  }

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
    const p = await o.islem.belgePdf(raporPdfSatirlari(r));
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
        <p className="small muted">İşaretli dosyalar rapora girer. Göndermeden önce her bölümü okuyun; boş bölüm yazılmaz. İç notlar ve görevler rapora girmez.</p>
        {dosyalar.map((d) => (
          <div key={d.kayit} className="mr-dosya">
            <div className="mr-dosya-ust">
              <label className="mr-dosya-ad">
                <input type="checkbox" checked={d.secili} onChange={(e) => { const evet = e.target.checked; degis(d.kayit, (x) => ({ ...x, secili: evet })); if (!evet) ac(d.kayit, false); }} />
                <span>{d.baslik} <span className="small muted">{[d.baslik === d.kayit ? "" : d.kayit, d.kapali ? "kapalı" : ""].filter(Boolean).join(" · ")}</span></span>
              </label>
              {d.secili ? <button type="button" className="btn link" aria-expanded={acik.has(d.kayit)} aria-label={`${acik.has(d.kayit) ? "Metni gizle" : "Metni düzenle"}: ${d.kayit}`} onClick={() => ac(d.kayit, !acik.has(d.kayit))}>{acik.has(d.kayit) ? "Metni gizle" : "Metni düzenle"}</button> : null}
            </div>
            {d.secili && acik.has(d.kayit) ? (
              <div className="mr-dosya-ic">
                {d.bolumler.map((b) => (
                  <label key={b.id} className="small mr-alan">
                    {b.baslik}
                    <textarea className="textarea" aria-label={`${d.kayit} · ${b.baslik}`} readOnly={yazan?.kayit === d.kayit} rows={Math.min(8, Math.max(2, b.metin.split("\n").length + 1))} value={b.metin} onChange={(e) => { const metin = e.target.value; degis(d.kayit, (x) => ({ ...x, bolumler: x.bolumler.map((y) => (y.id === b.id ? { ...y, metin } : y)) })); }} />
                  </label>
                ))}
                {o.modelli ? (
                  <div className="mr-sira">
                    <button type="button" className="btn sm" disabled={mesgul} aria-label={`Asistanla yaz: ${d.kayit}`} onClick={() => void asistanlaYaz(d)}>Asistanla yaz</button>
                    <button type="button" className="btn ghost sm" disabled={mesgul} aria-label={`Belge seç: ${d.kayit}`} onClick={() => setSecici(d.kayit)}>Belge seç</button>
                    {(belgeler[d.kayit] ?? []).map((b) => (
                      <button key={b.id} type="button" className="chip mr-belge" disabled={mesgul} aria-label={`Okunacaklardan çıkar: ${b.ad}`} onClick={() => setBelgeler((x) => ({ ...x, [d.kayit]: (x[d.kayit] ?? []).filter((y) => y.id !== b.id) }))}>{b.ad} <span aria-hidden="true">×</span></button>
                    ))}
                    {sonuc?.kayit === d.kayit && sonuc.onceki ? <button type="button" className="btn ghost sm" onClick={() => { const eski = sonuc.onceki as RaporBolumu[]; degis(d.kayit, (x) => ({ ...x, bolumler: eski })); setSonuc(null); }}>Önceki metne dön</button> : null}
                  </div>
                ) : null}
                {yazan?.kayit === d.kayit ? <BekleyenYanit akan={yazan.akan} dusunuyor={false} gecen={Math.round((Date.now() - yazan.basladi) / 1000)} onDurdur={() => durdurucu.current?.abort()} /> : null}
                {sonuc?.kayit === d.kayit && sonuc.hata ? <ModelHataKarti kod={sonuc.hata.kod} p={sonuc.hata.p} onYeniden={() => void asistanlaYaz(d)} /> : null}
                {sonuc?.kayit === d.kayit && sonuc.not ? <p className="small" role="status">{sonuc.not}</p> : null}
                {sonuc?.kayit === d.kayit && sonuc.rol !== undefined ? <YanitSatiri okunan={[...(sonuc.okunan ?? [])]} rol={sonuc.rol} yedek={sonuc.yedek === true} sn={sonuc.sn ?? 0} bos="Yalnız raporun kendi bilgileri gitti" /> : null}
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
