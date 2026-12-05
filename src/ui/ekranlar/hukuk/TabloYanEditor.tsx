import { useMemo, useState, type FormEvent } from "react";
import { BILIRKISI_MERCILERI } from "../../../servis/hesapla";
import { gunleriYaz, vergiSatirAdi, resmiTabloGorunumu, type TabloGorunumu } from "../../../servis/resmiGirdi";
import { alindi, kayitSonucu } from "../../../oturum/kayitSonucu";
import { KaydetDugmesi, Pencere, PencereAlt, Segment, Tablo, useToast } from "../../ds";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { AcilirMenu, MenuOgesi } from "../ortak/AcilirMenu";
import { sahteOranAcik, sahteOranGetir } from "../../../oturum/sahteOran";
import type { OranGetir } from "../../../servis/resmiOran";
import { elleYazildi } from "./oranIslendi";
import { bindeOnizleme, bindeYuzde, topluSatirlariOku, gunIsoya, kararVerenSatirlar, tabloSekli, yeniAnahtar, type TabloSekli } from "./tabloSekli";

const SAYFA_GETIR: OranGetir = import.meta.env.MODE === "sahte" && sahteOranAcik(location.search) ? sahteOranGetir : (u, i) => fetch(u, i);
type Birim = "yuzde" | "binde";
const gg = gunleriYaz;

/** Does this row hold a per cent figure (so the ‰ switch applies)? */
function yuzdeMi(t: TabloGorunumu, a: string): boolean {
  if (t.tanim.tur === "oran") return t.tanim.birim !== "endeks";
  return t.tanim.degerler?.find((v) => v.ad === vergiSatirAdi(t.tanim.ad, a))?.tur === "yuzde";
}
const tlMi = (t: TabloGorunumu, a: string): boolean => t.tanim.degerler?.find((v) => v.ad === vergiSatirAdi(t.tanim.ad, a))?.tur === "tl" || t.tanim.ad === "asgari-ucret" || t.tanim.ad === "kidem-tavani" || t.tanim.ad === "bilirkisi";
const deger = (t: TabloGorunumu, a: string, b: string): string => (yuzdeMi(t, a) ? `%${b}` : tlMi(t, a) ? `${b} TL` : b);

/** The new row's name for the table's shape: what the person must say besides the figure. */
const SEKIL_ETIKETI: Record<TabloSekli, string> = { gun: "Yeni dönem ekle", yillik: "Yeni yıl ekle", donemli: "Yeni dönem ekle", ucret: "Yeni dönem ekle", uzman: "Yeni dönem ekle", tekil: "Yeni değer ekle", salt: "" };

function YeniSatir({ t, sekil, gunIso, onKaydedildi, yazildi }: { t: TabloGorunumu; sekil: TabloSekli; gunIso: string; onKaydedildi: () => void; yazildi: (satirlar: string[]) => void }) {
  const komut = useKomut();
  const bildir = useToast();
  const adlar = t.tanim.degerler?.map((v) => v.ad) ?? [];
  const [f, setF] = useState({ ad: adlar[0] ?? "", yil: String(Number(gunIso.slice(0, 4)) + 1), bas: "", son: "", gun: "", kategori: BILIRKISI_MERCILERI[0]?.[1] ?? "", dayanak: "", b: "" });
  const [birim, setBirim] = useState<Birim>("yuzde");
  const [hata, setHata] = useState("");
  const [kaydedildi, setKaydedildi] = useState(0);
  const anahtar = yeniAnahtar(sekil, f);
  const yuzde = yuzdeMi(t, sekil === "gun" ? "" : anahtar);
  const onizleme = yuzde && birim === "binde" && f.b.trim() ? bindeOnizleme(f.b) : null;
  const ad = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const dayanakGerek = sekil === "ucret" || sekil === "uzman";
  async function gonder(e: FormEvent) {
    e.preventDefault();
    setHata("");
    let b = f.b.trim();
    if (yuzde && birim === "binde") {
      const y = bindeYuzde(b);
      if (y === null) {
        setHata("Binde değer en çok iki ondalıklı yazılır; yüzde karşılığı tam çıkmıyor.");
        return;
      }
      b = y;
    }
    const a = sekil === "gun" ? f.gun.trim() : anahtar;
    const y = await komut.calistir("resmiTabloSatirEkle", { tablo: t.tanim.ad, a, b, ...(f.dayanak.trim() && sekil !== "uzman" ? { kaynak: f.dayanak.trim() } : {}) });
    if (!alindi(y)) {
      setHata(kayitSonucu(y)?.cumle ?? "Kaydedilemedi.");
      return;
    }
    yazildi([sekil === "gun" ? gunIsoya(a) : a]);
    bildir({ metin: `${t.tanim.baslik}: değer eklendi.`, tur: "tamam" });
    setF((x) => ({ ...x, b: "", gun: "", dayanak: "" }));
    setKaydedildi((n) => n + 1);
    onKaydedildi();
  }
  const donemAlani = sekil === "donemli" || sekil === "ucret" || sekil === "uzman";
  return (
    <form className="ty-form" aria-label={SEKIL_ETIKETI[sekil]} onSubmit={(e) => void gonder(e)}>
      <h3 className="ty-b">{SEKIL_ETIKETI[sekil]}</h3>
      {sekil === "gun" ? <label className="field">Yürürlük günü<input className="input" placeholder="01.01.2027" value={f.gun} onChange={ad("gun")} required /></label> : null}
      {sekil === "yillik" ? <label className="field">Yıl<input className="input" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={f.yil} onChange={ad("yil")} required /></label> : null}
      {donemAlani ? (
        <div className="ty-iki">
          <label className="field">Başlangıç<input className="input" type="date" value={f.bas} onChange={ad("bas")} required /></label>
          <label className="field">Bitiş<input className="input" type="date" min={f.bas} value={f.son} onChange={ad("son")} required /></label>
        </div>
      ) : null}
      {sekil === "uzman" ? (
        <label className="field">Tarife kategorisi<select className="select" value={f.kategori} onChange={ad("kategori")}>{[...BILIRKISI_MERCILERI.map(([, k]) => k), "Özel hukuk tüzel kişisi"].map((k) => <option key={k}>{k}</option>)}</select></label>
      ) : null}
      {sekil === "yillik" || sekil === "donemli" || sekil === "tekil" ? (
        <label className="field">Değer<select className="select" value={f.ad} onChange={ad("ad")}>{adlar.map((n) => <option key={n}>{n}</option>)}</select></label>
      ) : null}
      <label className="field">{sekil === "gun" ? (t.tanim.birim === "endeks" ? "Endeks" : "Oran") : yuzde ? "Oran" : "Tutar (TL)"}
        <span className="ty-deger">
          <input className="input num" inputMode="decimal" value={f.b} onChange={ad("b")} required />
          {yuzde ? <Segment etiket="Birim" tur="secim" secenekler={[{ id: "yuzde", ad: "%" }, { id: "binde", ad: "‰" }]} deger={birim} onDegis={(id) => setBirim(id as Birim)} /> : null}
        </span>
      </label>
      {onizleme ? <p className="small ty-onizleme" role="status">{onizleme}</p> : yuzde && birim === "binde" && f.b.trim() ? <p className="small ty-onizleme" role="status">Binde değer en çok iki ondalıklı yazılır.</p> : null}
      <label className="field">{dayanakGerek ? "Dayanak" : "Dayanak (isteğe bağlı)"}<input className="input" value={f.dayanak} onChange={ad("dayanak")} required={dayanakGerek} /></label>
      {hata ? <p className="small hk-uyari" role="alert">{hata}</p> : null}
      <div className="btn-row"><KaydetDugmesi calisiyor={komut.calisiyor} kaydedildi={kaydedildi}>Kaydet</KaydetDugmesi></div>
    </form>
  );
}

/** A whole tariff pasted in one go: the old → new preview, then ONE save (`resmiTabloTopluYaz`). */
function TopluYapistir({ t, sekil, gunIso, onKaydedildi, yazildi }: { t: TabloGorunumu; sekil: TabloSekli; gunIso: string; onKaydedildi: () => void; yazildi: (satirlar: string[]) => void }) {
  const komut = useKomut();
  const bildir = useToast();
  const [acik, setAcik] = useState(false);
  const [metin, setMetin] = useState("");
  const [yil, setYil] = useState(String(Number(gunIso.slice(0, 4)) + 1));
  const [bas, setBas] = useState("");
  const [son, setSon] = useState("");
  const [birim, setBirim] = useState<Birim>("yuzde");
  const [hata, setHata] = useState("");
  const onek = sekil === "yillik" ? `${yil.trim()} · ` : sekil === "donemli" ? `${bas} – ${son} · ` : "";
  const satirlar = useMemo(() => topluSatirlariOku(metin).map((s) => ({ a: sekil === "gun" ? s.a : `${onek}${s.a}`, b: s.b })), [metin, onek, sekil]);
  const yuzdeVar = satirlar.some((s) => yuzdeMi(t, s.a.replace(/^.* · /, "")) || (sekil === "gun" && yuzdeMi(t, "")));
  if (sekil === "salt") return null;
  const onizleme = satirlar.map((s) => {
    const iso = sekil === "gun" ? gunIsoya(s.a) : s.a;
    const eski = t.satirlar.find((x) => x.a === iso || x.a === s.a);
    return { ...s, eski: eski ? deger(t, eski.a, eski.b) : "yok" };
  });
  async function kaydet() {
    setHata("");
    const y = await komut.calistir("resmiTabloTopluYaz", { tablo: t.tanim.ad, satirlar, ...(yuzdeVar && birim === "binde" ? { birim: "binde" as const } : {}) });
    if (!alindi(y)) {
      setHata(kayitSonucu(y)?.cumle ?? "Kaydedilemedi; hiçbir değer yazılmadı.");
      return;
    }
    yazildi(satirlar.map((s) => (sekil === "gun" ? gunIsoya(s.a) : s.a)));
    bildir({ metin: `${t.tanim.baslik}: ${satirlar.length} değer eklendi.`, tur: "tamam" });
    setMetin("");
    setAcik(false);
    onKaydedildi();
  }
  if (!acik) return <p className="ty-alt"><button type="button" className="btn link" onClick={() => setAcik(true)}>Tarifenin tamamını yapıştır</button></p>;
  return (
    <section className="ty-form" aria-label="Toplu yapıştır">
      <h3 className="ty-b">Tarifenin tamamını yapıştır</h3>
      {sekil === "yillik" ? <label className="field">Yıl<input className="input" inputMode="numeric" maxLength={4} value={yil} onChange={(e) => setYil(e.target.value)} /></label> : null}
      {sekil === "donemli" ? (
        <div className="ty-iki">
          <label className="field">Başlangıç<input className="input" type="date" value={bas} onChange={(e) => setBas(e.target.value)} /></label>
          <label className="field">Bitiş<input className="input" type="date" min={bas} value={son} onChange={(e) => setSon(e.target.value)} /></label>
        </div>
      ) : null}
      <label className="field">Değerler (alt alta; her biri: ad, boşluk veya sekme, tutar)<textarea className="textarea" rows={6} value={metin} onChange={(e) => setMetin(e.target.value)} placeholder={sekil === "gun" ? "01.01.2027\t48,25" : "Sulh hukuk mahkemesi\t24.000,00"} /></label>
      {yuzdeVar ? <Segment etiket="Birim" tur="secim" secenekler={[{ id: "yuzde", ad: "%" }, { id: "binde", ad: "‰" }]} deger={birim} onDegis={(id) => setBirim(id as Birim)} /> : null}
      {onizleme.length > 0 ? (
        <Tablo ad={`onizleme-${t.tanim.ad}`} etiket="Önizleme" sutunlar={[
          { id: "ad", baslik: "Ad", hucre: (r: { a: string }) => gg(r.a), satirBasi: true },
          { id: "eski", baslik: "Şimdi", sag: true, hucre: (r: { eski: string }) => r.eski },
          { id: "yeni", baslik: "Yeni", sag: true, hucre: (r: { b: string }) => r.b },
        ]} satirlar={onizleme} anahtar={(r) => r.a} />
      ) : null}
      {hata ? <p className="small hk-uyari" role="alert">{hata}</p> : null}
      <div className="btn-row">
        <KaydetDugmesi type="button" calisiyor={komut.calisiyor} disabled={satirlar.length === 0} onClick={() => void kaydet()}>{satirlar.length > 0 ? `${satirlar.length} değeri kaydet` : "Kaydet"}</KaydetDugmesi>
        <button type="button" className="btn ghost" onClick={() => setAcik(false)}>Vazgeç</button>
      </div>
    </section>
  );
}

/** One current row: its figure, a mark when it decides the calculation, and a correction in place. */
function SatirDuzelt({ t, s, karar, onKaydedildi, yazildi }: { t: TabloGorunumu; s: TabloGorunumu["satirlar"][number]; karar: boolean; onKaydedildi: () => void; yazildi: (satirlar: string[]) => void }) {
  const komut = useKomut();
  const [acik, setAcik] = useState(false);
  const [b, setB] = useState(s.b);
  const [hata, setHata] = useState("");
  async function kaydet(e: FormEvent) {
    e.preventDefault();
    const y = await komut.calistir("resmiTabloSatirDuzelt", { tablo: t.tanim.ad, eskiA: s.a, a: s.a, b, beklenenB: s.b });
    if (!alindi(y)) {
      setHata(kayitSonucu(y)?.cumle ?? "Kaydedilemedi.");
      return;
    }
    yazildi([s.a]);
    setAcik(false);
    onKaydedildi();
  }
  return (
    <li className={`ty-satir${karar ? " karar" : ""}`}>
      <div className="ty-satir-ust">
        <span className="ty-ad">{t.tanim.tur === "oran" ? s.goster : gg(s.a)}{karar ? <span className="muted"> · bu hesapta geçerli</span> : null}</span>
        <span className="num">{deger(t, s.a, s.b)}</span>
        {acik ? null : <button type="button" className="btn ghost sm" aria-label={`${gg(s.a)} düzelt`} onClick={() => setAcik(true)}>Düzelt</button>}
      </div>
      {acik ? (
        <form className="ty-duzelt" aria-label={`${gg(s.a)} düzelt`} onSubmit={(e) => void kaydet(e)}>
          <input className="input num" aria-label="Değer" inputMode="decimal" value={b} onChange={(e) => setB(e.target.value)} />
          <button type="submit" className="btn sm" disabled={komut.calisiyor || b.trim() === ""}>Kaydet</button>
          <button type="button" className="btn ghost sm" onClick={() => { setAcik(false); setB(s.b); setHata(""); }}>Vazgeç</button>
          {hata ? <p className="small hk-uyari" role="alert">{hata}</p> : null}
        </form>
      ) : null}
    </li>
  );
}

/**
 * The one editor of an official table (20-UB-05): its current rows, a row for the new period or year beside the old ones (never
 * over them), the ‰ ↔ % switch with its exact preview, and a whole tariff pasted in one go. The administrator's: for anyone else
 * it draws nothing. Opened from Resmî tablolar and from a calculator's table line (`gun` = the day the calculation decides by).
 */
export function TabloYanEditor({ tablo, gun, acik, onKapat, onKaydedildi, getir = SAYFA_GETIR }: { tablo: string; gun: string; acik: boolean; onKapat: () => void; onKaydedildi: () => void; getir?: OranGetir }) {
  const o = useOturum();
  const yonetici = useYonetici();
  const komut = useKomut();
  const t = useMemo(() => (o.magaza ? resmiTabloGorunumu(o.magaza)?.find((x) => x.tanim.ad === tablo) : undefined), [o.magaza, tablo]);
  const [gecmis, setGecmis] = useState(false);
  // 2.20.1: a row written by hand for a period a proposal covers decides that proposal (the view is the one from before the write)
  const yazildi = (satirlar: string[]): void => {
    const gorunum = o.magaza ? resmiTabloGorunumu(o.magaza) : null;
    if (gorunum && t) void elleYazildi(getir, gorunum, t.tanim.ad, satirlar);
  };
  if (!acik || !yonetici || !t) return null;
  const sekil = tabloSekli(t.tanim);
  const karar = kararVerenSatirlar(t, gun);
  const siralı = [...t.satirlar].sort((a, b) => (t.tanim.tur === "oran" ? b.a.localeCompare(a.a) : 0));
  return (
    <Pencere baslik={t.tanim.baslik} kenar sinif="ok-pencere" onKapat={onKapat} disKapatir={false} alt={<PencereAlt onVazgec={onKapat} vazgec="Kapat" />}>
      {t.bozuk ? <p className="small hk-uyari" role="alert">Kayıtlı değer okunamadı; yeni bir değer eklenirse yerine yazılır.</p> : null}
      {sekil === "salt" ? <p className="small muted">Bu tablo programın kendi verisidir.</p> : (
        <>
          <div className="ty-ust">
            <h3 className="ty-b">{gecmis ? "Geçmiş" : "Şimdiki değerler"}</h3>
            {t.satirlar.length > 0 || t.gecmis.length > 0 ? (
              <AcilirMenu etiket="⋯" ad={`${t.tanim.baslik} işlemleri`} sinif="btn ghost sm ke-menu">
                {(kapat) => (
                  <>
                    {t.satirlar.length > 0 ? <MenuOgesi ikon="check" onClick={() => { kapat(); void komut.calistir("resmiTabloGuncelIsaretle", { tablo: t.tanim.ad }); }}>Güncel olarak işaretle</MenuOgesi> : null}
                    {t.gecmis.length > 0 ? <MenuOgesi ikon="hourglass" onClick={() => { kapat(); setGecmis(!gecmis); }}>{gecmis ? "Değerler" : "Geçmiş"}</MenuOgesi> : null}
                  </>
                )}
              </AcilirMenu>
            ) : null}
          </div>
          {gecmis ? (
            <ul className="ty-liste">{t.gecmis.map((h, i) => <li key={i} className="ty-satir"><span className="ty-ad">{h.ne}</span><span className="small muted">{h.z} · {h.kim}</span></li>)}</ul>
          ) : t.satirlar.length === 0 ? (
            <p className="ty-bos">Henüz değer yok.</p>
          ) : (
            <ul className="ty-liste" aria-label="Şimdiki değerler">
              {siralı.map((s) => <SatirDuzelt key={s.a} t={t} s={s} karar={karar.has(s.a)} onKaydedildi={onKaydedildi} yazildi={yazildi} />)}
            </ul>
          )}
          <YeniSatir t={t} sekil={sekil} gunIso={gun} onKaydedildi={onKaydedildi} yazildi={yazildi} />
          <TopluYapistir t={t} sekil={sekil} gunIso={gun} onKaydedildi={onKaydedildi} yazildi={yazildi} />
        </>
      )}
    </Pencere>
  );
}
