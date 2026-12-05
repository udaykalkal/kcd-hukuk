import { useRef, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { IctihatPlug, KararGirdisi, KararKunyesi, KararOnizleme } from "../../../servis/ictihat";
import { KaydetDugmesi, Kapsul, Pencere, TarihAlani, tarihMetni } from "../../ds";
import { useOturumOpsiyonel } from "../../kancalar";
import { BelgeSecici, boyutMetni, type SeciliBelge } from "../belge/BelgeSecici";

type Giris = "yapistir" | "dosya" | "kunye";
const GIRISLER: readonly { id: Giris; ad: string }[] = [
  { id: "yapistir", ad: "Metin yapıştır" },
  { id: "dosya", ad: "Dosya seç" },
  { id: "kunye", ad: "Yalnız künye" },
];
const BOS: KararKunyesi = { mahkeme: "", daire: "", esas: "", karar: "", tarih: "" };
/** A file from the computer travels inside the request; the relay refuses more than about 22 MB of it. */
const DOSYA_AZAMI = 15 * 1024 * 1024;

/** "Yargıtay 9. Hukuk Dairesi · 2023/1234 E., 2024/567 K. · 12.03.2024": a decision named the way lawyers cite it. */
export function kararKunyeMetni(k: KararKunyesi): string {
  const numara = [k.esas ? `${k.esas} E.` : "", k.karar ? `${k.karar} K.` : ""].filter((x) => x).join(", ");
  return [[k.mahkeme, k.daire].filter((x) => x).join(" "), numara, tarihMetni(k.tarih)].filter((x) => x).join(" · ");
}

function dosyaOku(f: File): Promise<{ ad: string; mime: string; icerik: string }> {
  return new Promise((coz, red) => {
    const o = new FileReader();
    o.onerror = () => red(new Error("okunamadi"));
    o.onload = () => coz({ ad: f.name, mime: f.type, icerik: String(o.result).replace(/^data:[^,]*,/, "") });
    o.readAsDataURL(f);
  });
}

/**
 * "Karar ekle": a sheet in two steps. First what the lawyer has (the text pasted, a PDF / UDF from the computer or from Drive,
 * or only the künye); then the künye the program read from it, editable, with a warning when the same decision is already
 * there. "Ekle" puts it into the office's own source, searchable at once. From a dosya (`dosyaNo`) the decision is also tied to
 * that dosya: `emsalaEkle` writes it into the dosya's Emsal list, and a decision that is already in the source can still be
 * tied to the dosya.
 */
export function KararEkle({ plug, onKapat, onEklendi, dosyaNo, baslangicDosya, emsalaEkle }: {
  plug: IctihatPlug;
  onKapat: () => void;
  /** The decision is in; `kunye` is how it is named. */
  onEklendi: (kunye: string) => void;
  dosyaNo?: string;
  /** A file that is already chosen (the ⋯ menu of a belge in a dosya). */
  baslangicDosya?: SeciliBelge;
  emsalaEkle?: (kunye: string) => Promise<boolean>;
}) {
  const oturum = useOturumOpsiyonel();
  const [giris, setGiris] = useState<Giris>(baslangicDosya ? "dosya" : "yapistir");
  const [metin, setMetin] = useState("");
  const [drive, setDrive] = useState<SeciliBelge | null>(baslangicDosya ?? null);
  const [bilgisayar, setBilgisayar] = useState<{ ad: string; mime: string; icerik: string } | null>(null);
  const [surucuAcik, setSurucuAcik] = useState(false);
  const [adim, setAdim] = useState<"giris" | "kunye">("giris");
  const [onizleme, setOnizleme] = useState<KararOnizleme | null>(null);
  const [kunye, setKunye] = useState<KararKunyesi>(BOS);
  const [zaten, setZaten] = useState<{ id: string; arsivde: boolean } | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  const dosyaGirdisi = useRef<HTMLInputElement>(null);

  const dosyaSecili = drive !== null || bilgisayar !== null;
  const devam = giris === "yapistir" ? metin.trim().length > 0 : giris === "dosya" ? dosyaSecili : true;

  async function bilgisayardanSec(f: File | undefined) {
    if (!f) return;
    if (f.size > DOSYA_AZAMI) {
      setHata(hataMetni("belge_buyuk"));
      return;
    }
    try {
      setBilgisayar(await dosyaOku(f));
      setDrive(null);
      setHata("");
    } catch {
      setHata(hataMetni("belge_metinsiz"));
    }
  }

  function girdi(): KararGirdisi {
    const ek = dosyaNo ? { dosyaNo } : {};
    if (giris === "yapistir") return { metin, ...ek };
    if (giris === "dosya") return drive ? { dosyaId: drive.id, ...ek } : bilgisayar ? { dosya: bilgisayar, ...ek } : ek;
    return ek;
  }

  async function oku() {
    setHata("");
    if (giris === "kunye") {
      setOnizleme(null);
      setKunye(BOS);
      setZaten(null);
      setAdim("kunye");
      return;
    }
    setMesgul(true);
    const r = await plug.kararOnizle(girdi());
    setMesgul(false);
    if (!r.ok) {
      setHata(hataMetni(r.kod, r.p ?? {}));
      return;
    }
    setOnizleme(r.deger);
    setKunye(r.deger.kunye);
    setZaten(r.deger.ayni ? { id: r.deger.ayni, arsivde: r.deger.arsivde === true } : null);
    setAdim("kunye");
  }

  function degistir(alan: keyof KararKunyesi, deger: string) {
    setKunye((k) => ({ ...k, [alan]: deger }));
    setZaten(null);
  }

  async function ekle() {
    setHata("");
    setMesgul(true);
    const ek = dosyaNo ? { dosyaNo } : {};
    const metinli = giris === "yapistir" ? metin : (onizleme?.metin ?? "");
    const r = await plug.kararEkle({ ...(metinli ? { metin: metinli } : {}), kunye, ...ek });
    if (!r.ok) {
      setMesgul(false);
      if (r.kod === "karar_zaten_var") setZaten({ id: r.p?.id ?? "", arsivde: r.p?.arsivde === "1" });
      else setHata(hataMetni(r.kod, r.p ?? {}));
      return;
    }
    const ad = kararKunyeMetni(kunye);
    // from a dosya the decision is also kept in that dosya's Emsal list; a refusal there is said by the command's own notice
    if (emsalaEkle) await emsalaEkle(ad);
    setMesgul(false);
    onEklendi(ad);
    onKapat();
  }

  async function yalnizDosyayaEkle() {
    if (!emsalaEkle) return;
    setMesgul(true);
    const ad = kararKunyeMetni(kunye);
    const tamam = await emsalaEkle(ad);
    setMesgul(false);
    if (tamam) onKapat();
  }

  const kunyeEksik = !(kunye.esas.trim() || kunye.karar.trim()) || !(kunye.mahkeme.trim() || kunye.daire.trim());
  const alt = adim === "giris" ? (
    <div className="btn-row">
      <button type="button" className="btn primary" disabled={!devam || mesgul} onClick={() => void oku()}>{giris === "kunye" ? "Devam" : mesgul ? "Okunuyor…" : "Künyeyi oku"}</button>
      <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
    </div>
  ) : (
    <div className="btn-row">
      <KaydetDugmesi type="button" calisiyor={mesgul} disabled={kunyeEksik || zaten !== null} sirasinda="Ekleniyor…" onClick={() => void ekle()}>Ekle</KaydetDugmesi>
      <button type="button" className="btn" disabled={mesgul} onClick={() => setAdim("giris")}>Geri</button>
      <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
    </div>
  );

  return (
    <Pencere baslik="Karar ekle" boyut="L" disKapatir={false} onKapat={onKapat} alt={alt}>
      <div className="kk">
        {adim === "giris" ? (
          <>
            <p className="small muted">Kararın metnini yapıştırın ya da bir PDF / UDF dosyası seçin. Künyeyi biz okuruz, bir sonraki adımda siz düzeltirsiniz.</p>
            <div className="seg" role="group" aria-label="Kararı nasıl vereceksiniz">
              {GIRISLER.map((g) => (
                <button key={g.id} type="button" aria-pressed={giris === g.id} onClick={() => { setGiris(g.id); setHata(""); }}>{g.ad}</button>
              ))}
            </div>
            {giris === "yapistir" ? (
              <div className="field">
                <label htmlFor="kk-metin">Karar metni</label>
                <textarea id="kk-metin" className="textarea kk-metin" rows={10} value={metin} onChange={(e) => setMetin(e.target.value)} placeholder="Kararın metnini buraya yapıştırın. Başlıktaki mahkeme, esas ve karar numarası kendiliğinden okunur." />
              </div>
            ) : giris === "dosya" ? (
              <div className="kk-dosya">
                <div className="btn-row">
                  <button type="button" className="btn" onClick={() => dosyaGirdisi.current?.click()}>Bilgisayardan seç</button>
                  {oturum?.belgeli ? <button type="button" className="btn" onClick={() => setSurucuAcik(true)}>Drive'dan seç</button> : null}
                  <input ref={dosyaGirdisi} type="file" className="kk-gizli" aria-label="Karar dosyası" accept=".pdf,.udf,.txt,.doc,.docx,.png,.jpg,.jpeg" onChange={(e) => { void bilgisayardanSec(e.target.files?.[0]); e.target.value = ""; }} />
                </div>
                {drive ? <p className="kk-secili" role="status">{drive.ad}</p> : bilgisayar ? <p className="kk-secili" role="status">{bilgisayar.ad} · {boyutMetni(Math.round(bilgisayar.icerik.length * 0.75))}</p> : <p className="small muted">PDF, UDF, Word ya da metin dosyası. Taranmış sayfalar da okunur.</p>}
                <p className="small muted">PDF, tarama ve bazı Word dosyalarını Drive okur: dönüştürülmüş kopyası ofisin Drive'ında kalır, program onu silmez.</p>
              </div>
            ) : (
              <p className="small muted">Yalnız künyeyi girerek eklerseniz karar metni olmaz ve yalnız numaralarıyla bulunur. Metni olan bir karar her zaman daha iyidir.</p>
            )}
          </>
        ) : (
          <>
            {zaten ? (
              <div className="kk-uyari" role="alert">
                <Kapsul ton="kiremit">Zaten var</Kapsul>
                <span>{zaten.arsivde ? "Bu karar daha önce ofis kararlarına eklenmiş ve aramadan çıkarılmış." : "Bu karar ofis kararlarında zaten kayıtlı; ikinci kez eklenmez."}</span>
                {emsalaEkle && !zaten.arsivde ? <button type="button" className="btn sm" disabled={mesgul} onClick={() => void yalnizDosyayaEkle()}>Yalnız bu dosyanın emsallerine ekle</button> : null}
              </div>
            ) : null}
            <form className="kk-form" aria-label="Künye" onSubmit={(e) => { e.preventDefault(); if (!kunyeEksik && !mesgul && !zaten) void ekle(); }}>
              <div className="field">
                <label htmlFor="kk-mahkeme">Mahkeme</label>
                <input id="kk-mahkeme" className="input" value={kunye.mahkeme} onChange={(e) => degistir("mahkeme", e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="kk-daire">Daire</label>
                <input id="kk-daire" className="input" value={kunye.daire} onChange={(e) => degistir("daire", e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="kk-esas">Esas no</label>
                <input id="kk-esas" className="input" placeholder="2023/1234" value={kunye.esas} onChange={(e) => degistir("esas", e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="kk-karar">Karar no</label>
                <input id="kk-karar" className="input" placeholder="2024/567" value={kunye.karar} onChange={(e) => degistir("karar", e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="kk-tarih">Karar tarihi</label>
                <TarihAlani id="kk-tarih" deger={kunye.tarih} onDegis={(iso) => degistir("tarih", iso)} kisayol={false} takvim={false} />
              </div>
            </form>
            {onizleme?.ozet ? <p className="kk-ozet"><span className="small muted">Metinden</span>{onizleme.ozet}</p> : null}
            {onizleme === null || onizleme.metinsiz ? <p className="small muted">Karar metni eklenmeyecek; karar yalnız numaralarıyla bulunur.</p> : null}
            {kunyeEksik && !zaten ? <p className="small muted">Mahkemeyi ve esas ya da karar numarasını girince Ekle açılır.</p> : null}
          </>
        )}
        {hata ? <p className="small kk-hata" role="alert">{hata}</p> : null}
      </div>
      {surucuAcik ? (
        <BelgeSecici baslik="Karar dosyasını seçin" tekli secili={drive ? [drive] : []} onDegis={(s) => { setDrive(s[0] ?? null); setBilgisayar(null); setSurucuAcik(false); }} onKapat={() => setSurucuAcik(false)} />
      ) : null}
    </Pencere>
  );
}
