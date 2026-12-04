import { useEffect, useRef, useState } from "react";
import type { DosyaTur } from "../../../alan/dosya/sorgular";
import type { DosyaOzeti } from "../../../alan/kayit/sorguOzet";
import { type HataKodu } from "../../../cekirdek/hata";
import { gunYaz } from "../../../cekirdek/sure";
import { bugun } from "../../../cekirdek/tarih";
import { turKur } from "../../../alan/asistan/sorgular";
import { yanitRolu } from "../asistan/yanitRolu";
import { dosyaKlasoruBelgeleri, dosyaOzetiIste, ozetSinirla, OZET_SINIRI } from "../../../servis/dosyaOzeti";
import { useKomut, useOturum } from "../../kancalar";
import { kayitSonucu, redKodu } from "../../../oturum/kayitSonucu";
import { Bolum, BolumBos } from "../../ds";
import { ModelHataKarti } from "../ortak/ModelHataKarti";
import { YanitSatiri } from "../asistan/YanitKartlari";
import { BekleyenYanit } from "../asistan/YanitKartlari";

/** The line under a draft: what was read, which office role answered, how long it took (the same line as under every answer). */
interface YanitBilgisi { okunan: string[]; kesik: string[]; sigmayan: string[]; okunamayan?: string[]; rol?: string; yedek?: true; sn: number }

interface Red {
  kod: HataKodu;
  p?: Record<string, string>;
}

/**
 * "Dava özeti": the one summary kept with the dosya. It is shown as saved; the lawyer edits it by hand, or has the assistant
 * write a draft from the dosya's Drive folder. A draft only lands in the edit box: nothing is written to a sheet until
 * the lawyer presses Kaydet.
 */
/** The card's title by kind of file: the name a lawyer uses for that kind (2.9). */
export const OZET_BASLIGI: Record<DosyaTur, string> = { dava: "Dava özeti", icra: "Takip özeti", sorusturma: "Soruşturma özeti", arabuluculuk: "Arabuluculuk özeti" };

export function OzetKart({ dosyaNo, klasor, okunan, simdi, tur = "dava" }: { dosyaNo: string; klasor: string; okunan: DosyaOzeti | null; simdi: Date; tur?: DosyaTur }) {
  const baslik = OZET_BASLIGI[tur];
  const o = useOturum();
  const komut = useKomut();
  const yazabilir = o.magaza !== null && o.profil !== null;
  const modelli = o.modelli;
  // what was saved from this page: shown until the next read brings the same row back
  const [yerel, setYerel] = useState<DosyaOzeti | null>(null);
  const mevcut = yerel ?? okunan;
  const [duzen, setDuzen] = useState(false);
  const [metin, setMetin] = useState("");
  const [onceki, setOnceki] = useState<string | null>(null);
  const [notlar, setNotlar] = useState<string[]>([]);
  // the files that cannot be read, while the others can: the lawyer may have the summary written without them
  const [devam, setDevam] = useState<string[] | null>(null);
  const [red, setRed] = useState<Red | null>(null);
  const [bilgi, setBilgi] = useState<YanitBilgisi | null>(null);
  // the sentence of a save that is only waiting or in conflict: the text is then shown, but not as a saved summary
  const [bekleyenCumle, setBekleyenCumle] = useState<string | null>(null);
  const [yaziyor, setYaziyor] = useState(false);
  const [akan, setAkan] = useState("");
  const [dusunuyor, setDusunuyor] = useState(false);
  const [gecen, setGecen] = useState(0);
  const durdurucu = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!yaziyor) return;
    setGecen(0);
    const t = setInterval(() => setGecen((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [yaziyor]);

  function ac() {
    setDevam(null);
    setBekleyenCumle(null);
    setMetin(mevcut?.metin ?? "");
    setNotlar([]);
    setBilgi(null);
    setRed(null);
    setDuzen(true);
  }

  function vazgec() {
    setDuzen(false);
    setOnceki(null);
    setNotlar([]);
    setBilgi(null);
    setRed(null);
  }

  async function kaydet() {
    const y = await komut.calistir("ozetKaydet", { dosya: dosyaNo, metin });
    const sonuc = kayitSonucu(y);
    if (sonuc === null) return;
    const red = redKodu(y);
    if (red) {
      setRed({ kod: red.kod, ...(red.p ? { p: red.p } : {}) });
      return;
    }
    setYerel({ metin: metin.trim(), duzenleyen: o.profil?.kisa ?? "", tarih: gunYaz(bugun(simdi)) });
    vazgec();
    // only a saved summary counts as saved; one that waits or clashes says so under the text
    setBekleyenCumle(sonuc.durum === "yazildi" ? null : sonuc.cumle);
  }

  async function agentYaz(disarida?: string[]) {
    if (yaziyor) return;
    const eski = mevcut?.metin ?? "";
    // the one function that decides every turn: this door is the summary card, answered into a form field, in one shot
    // the folder is listed once: its count goes to `turKur`, the list itself to the request
    const klasorListesi = await dosyaKlasoruBelgeleri(o.islem, klasor);
    const karar = turKur({ yer: "ozetKart", dosya: { tur: "dosya", klasor: klasorListesi.ok && klasorListesi.dosyalar.length > 0 ? "dolu" : klasor.trim() ? "bos" : "bagli_degil", klasorBelgeSayisi: klasorListesi.ok ? klasorListesi.dosyalar.length : 0 }, belge: null, secimVar: false, is: "ozetle", kaynak: { secilen: 0, ek: 0, kararlar: 0, kaynakKarakter: 0, kesikAdlar: [] }, sablon: null, sabitEfor: "", yazi: "" });
    if (!karar.izinli) { setNotlar([karar.eksik]); return; }
    setRed(null);
    setNotlar([]);
    setDevam(null);
    setBilgi(null);
    const basladi = Date.now();
    setYaziyor(true);
    setAkan("");
        setDusunuyor(false);
    const kes = new AbortController();
    durdurucu.current = kes;
    let toplanan = "";
    try {
      const s = await dosyaOzetiIste(o.islem, { dosyaNo, klasor, ...(eski ? { onceki: eski } : {}), ...(disarida ? { disarida } : {}) }, bugun(simdi), { parca: (p) => { if (!p) { setDusunuyor(true); return; } toplanan += p; setAkan(toplanan); }, sinyal: kes.signal }, { efor: karar.efor, kip: karar.kip, klasorListesi });
      if (s.durum === "yanit") {
        const k = ozetSinirla(s.metin);
        setMetin(k.metin);
        setOnceki(eski || null);
        setBilgi({ okunan: s.okunan.map((b) => b.ad), kesik: s.okunan.filter((b) => b.kisaltildi).map((b) => b.ad), sigmayan: s.sigmayan, ...(s.okunamayan ? { okunamayan: s.okunamayan } : {}), ...yanitRolu(o.islem, o.magaza, s), sn: Math.max(0, Math.round((Date.now() - basladi) / 1000)) });
        setNotlar(["Okuyup düzeltin, sonra Kaydet.", ...(k.kisaltildi ? ["Özet 2.000 karaktere kısaltıldı."] : []), ...(klasorListesi.ok && klasorListesi.listelenmeyen ? [`${klasorListesi.listelenmeyen} alt klasöre bakılamadı; oradaki belgeler özete girmedi.`] : [])]);
        setDuzen(true);
      } else if (s.durum === "okunamadi") {
        setNotlar([`Şu belgeler okunamadı; istek gönderilmedi: ${s.okunamayan.map((b) => b.ad).join("; ")}`]);
        if (s.kalanVar) setDevam(s.okunamayan.map((b) => b.id));
      } else if (s.kod === "claude_durduruldu") {
        setNotlar(["Durduruldu. Özet yazılmadı."]);
      } else {
        setRed({ kod: s.kod, ...(s.p ? { p: s.p } : {}) });
      }
    } finally {
      durdurucu.current = null;
      setAkan("");
      setYaziyor(false);
    }
  }

  const agentVar = modelli && yazabilir;

  return (
    <Bolum
      baslik={baslik}
      etiket={baslik}
      eylemler={
        <>
          {!duzen && !yaziyor && agentVar ? (
            <button type="button" className="btn sm" onClick={() => void agentYaz()}>{mevcut ? "Güncelle" : "Özeti yaz"}</button>
          ) : null}
          {!duzen && !yaziyor && yazabilir ? <button type="button" className="btn link" onClick={ac}>{mevcut ? "Düzenle" : "Elle yaz"}</button> : null}
        </>
      }
    >
        {yaziyor ? (
          <BekleyenYanit akan={akan} dusunuyor={dusunuyor} gecen={gecen} onDurdur={() => durdurucu.current?.abort()} />
        ) : duzen ? (
          <div className="dy-duzen">
            {onceki ? (
              <div className="dy-onceki">
                <span className="eyebrow">Önceki özet</span>
                <p className="dy-ozet-metin">{onceki}</p>
              </div>
            ) : null}
            {notlar.map((n) => <p key={n} className="small dy-not">{n}</p>)}
            {bilgi ? <YanitSatiri okunan={bilgi.okunan} kesik={bilgi.kesik} sigmayan={bilgi.sigmayan} okunamayan={bilgi.okunamayan ?? []} rol={bilgi.rol ?? ""} yedek={bilgi.yedek === true} sn={bilgi.sn} bos="Yalnız dosya bilgilerine bakıldı" /> : null}
            <label className="sr-only" htmlFor="dy-ozet-giris">{baslik}</label>
            <textarea autoFocus id="dy-ozet-giris" className="textarea" rows={10} maxLength={OZET_SINIRI} value={metin} onChange={(e) => setMetin(e.target.value)} />
            <div className="dy-duzen-alt">
              <span className="small muted num">{[...metin].length} / {OZET_SINIRI}</span>
              <span className="grow" />
              <button type="button" className="btn sm" disabled={komut.calisiyor} onClick={vazgec}>Vazgeç</button>
              <button type="button" className="btn sm" disabled={komut.calisiyor || metin.trim() === ""} onClick={() => void kaydet()}>Kaydet</button>
            </div>
          </div>
        ) : mevcut ? (
          <>
            <p className="dy-ozet-metin">{mevcut.metin}</p>
            {bekleyenCumle ? <p role="status" className="small dy-not">{bekleyenCumle}</p> : mevcut.duzenleyen || mevcut.tarih ? <p className="small muted dy-imza">{[mevcut.duzenleyen, mevcut.tarih].filter(Boolean).join(" · ")}</p> : null}
          </>
        ) : (
          <BolumBos>Bu dosya için özet yazılmadı.</BolumBos>
        )}
        {!duzen && !yaziyor ? notlar.map((n) => <p key={n} className="small dy-not">{n}</p>) : null}
        {!duzen && !yaziyor && devam ? <button type="button" className="btn sm" onClick={() => void agentYaz(devam)}>Okunanlarla devam et</button> : null}
        {red ? <ModelHataKarti kod={red.kod} p={red.p} onYeniden={() => void agentYaz()} /> : null}
    </Bolum>
  );
}
