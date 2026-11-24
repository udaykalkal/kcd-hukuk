import { useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import {
  adimMetni,
  gunYaz,
  hesapMi,
  kuralBul,
  SURE_KURALLARI,
  sureHesapla,
  TATIL_VERISI,
  type Birim,
  type Reddet,
  type SureSonucu,
  type TebligTuru,
} from "../../../cekirdek/sure";
import { bugun } from "../../../cekirdek/tarih";
import { sureGorunum, type HesapSatiri } from "../../../servis/sureGorunum";
import { kayitSatiri } from "../../kayitDurumu";
import { useKomut, useOturum } from "../../kancalar";

const YAZMA = "Yazma kapalı. Bir kopya revizyon kontrolünü kanıtlayana kadar yazılmaz.";

const TEBLIG: { id: TebligTuru; ad: string }[] = [
  { id: "fiziki", ad: "Fiziki" },
  { id: "uets", ad: "Uets" },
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

type DosyaTuru = "dava" | "icra" | "sorusturma" | "arabuluculuk";

/** A süre tab on the read cache. Missing means the tab was not read. */
export function sureTablosu(okuma: object | null): string[][] | undefined {
  if (!okuma || !Object.hasOwn(okuma, "sureler")) return undefined;
  const ham = (okuma as { sureler?: unknown }).sureler;
  if (!Array.isArray(ham)) return undefined;
  const satirlar: string[][] = [];
  for (const satir of ham) {
    if (!Array.isArray(satir)) return undefined;
    satirlar.push(satir.map((hucre) => (hucre == null ? "" : String(hucre))));
  }
  return satirlar;
}

export function SureBlok({
  dosyaNo,
  sureli,
  sureler,
  simdi,
  tur = "dava",
  kapaliBasla = false,
}: {
  /** On the dosya page the calculator stays folded until the lawyer asks for it ("Süre ekle"). */
  kapaliBasla?: boolean;
  dosyaNo: string;
  sureli: string;
  sureler: string[][] | undefined;
  simdi: Date;
  tur?: DosyaTuru;
}) {
  const [formAcik, setFormAcik] = useState(!kapaliBasla);
  const [kuralId, setKuralId] = useState("");
  const [tebligat, setTebligat] = useState<TebligTuru>("fiziki");
  const [baslangic, setBaslangic] = useState("");
  const [ivedi, setIvedi] = useState(false);
  const [tutuklu, setTutuklu] = useState(false);
  const [n, setN] = useState("");
  const [birim, setBirim] = useState<Birim>("gun");
  const [sonuc, setSonuc] = useState<SureSonucu | Reddet | null>(null);
  const o = useOturum();
  const komut = useKomut();
  const yazabilir = o.magaza !== null && o.profil !== null;
  const gun = bugun(simdi);
  const secilen = kuralBul(kuralId);
  const ek: HesapSatiri | null = sonuc && hesapMi(sonuc) && secilen ? { sonGun: sonuc.kanuni, baslik: secilen.ad } : null;
  const gorunum = sureGorunum(sureler, dosyaNo, gun, sureli, ek, tur);

  function yeniden() {
    const istek = {
      kuralId,
      baslangic,
      tebligat,
      bugun: gun,
      ivedi,
      tutuklu,
    };
    const sayi = Number(n);
    if (secilen?.n === null && Number.isInteger(sayi) && sayi > 0) {
      setSonuc(sureHesapla({ ...istek, n: sayi, birim }, SURE_KURALLARI, TATIL_VERISI));
      return;
    }
    setSonuc(sureHesapla(istek, SURE_KURALLARI, TATIL_VERISI));
  }

  return (
    <section className="card" aria-label="Süre">
      <div className="card-h">
        <h3 className="card-t">Süre</h3>
        {kapaliBasla ? <button type="button" className="btn ghost sm" aria-expanded={formAcik} onClick={() => setFormAcik(!formAcik)}>{formAcik ? "Hesabı kapat" : "Süre ekle"}</button> : null}
        {yazabilir ? null : <span className="small">{YAZMA}</span>}
      </div>
      <div className="card-b">
        {gorunum.okundu ? (
          gorunum.salt ? (
            <p>Süre listesi okundu; yinelenen başlık yüzünden satır gösterilmez.</p>
          ) : gorunum.acik.length ? (
            <ul className="rows">
              {gorunum.acik.map((s) => (
                <li key={s.kayitNo || s.baslik} className="row">
                  <span>{s.baslik}</span>
                  <span className="num">{gunYaz(s.guvenli)}</span>
                  <span className="small muted">{s.guvenli === s.sonGun ? "Son gün aynı" : `Son gün ${gunYaz(s.sonGun)}`}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Bu dosyada açık süre yok.</p>
          )
        ) : (
          <p>Süre listesi okunmadı.</p>
        )}
        {formAcik ? (
        <>
        <div className="pencere-2 dy-sure-form">
          <label className="dy-alan">
            <span>Kural</span>
            <select className="select" value={kuralId} onChange={(e) => setKuralId(e.target.value)}>
              <option value="">Seçin</option>
              {SURE_KURALLARI.map((k) => (
                <option key={k.id} value={k.id}>{k.ad}</option>
              ))}
            </select>
          </label>
          <label className="dy-alan">
            <span>Tebliğ türü</span>
            <select className="select" value={tebligat} onChange={(e) => setTebligat(e.target.value as TebligTuru)}>
              {TEBLIG.map((t) => (
                <option key={t.id} value={t.id}>{t.ad}</option>
              ))}
            </select>
          </label>
          <label className="dy-alan">
            <span>Tebliğ günü</span>
            <input className="input" type="date" value={baslangic} onChange={(e) => setBaslangic(e.target.value)} />
          </label>
          {secilen?.n === null ? (
            <>
              <label className="dy-alan">
                <span>Belgede yazan süre</span>
                <input className="input" type="number" min={1} value={n} onChange={(e) => setN(e.target.value)} />
              </label>
              <label className="dy-alan">
                <span>Birim</span>
                <select className="select" value={birim} onChange={(e) => setBirim(e.target.value as Birim)}>
                  {BIRIM.map((b) => (
                    <option key={b.id} value={b.id}>{b.ad}</option>
                  ))}
                </select>
              </label>
            </>
          ) : null}
          <div className="dy-secenekler">
            <label className="dy-onay">
              <input type="checkbox" checked={ivedi} onChange={(e) => setIvedi(e.target.checked)} /> Adli tatilde görülen iş
            </label>
            <label className="dy-onay">
              <input type="checkbox" checked={tutuklu} onChange={(e) => setTutuklu(e.target.checked)} /> Tutuklu
            </label>
          </div>
        </div>
        {sonuc && hesapMi(sonuc) ? (
          <div>
            <dl className="kv">
              <dt>Güvenli son gün</dt>
              <dd className="num">{gunYaz(sonuc.guvenli)}</dd>
              <dt>Kanuni son gün</dt>
              <dd className="num">{sonuc.kanuni === sonuc.guvenli ? `Kanuni son gün ${gunYaz(sonuc.kanuni)}` : gunYaz(sonuc.kanuni)}</dd>
              <dt>Tebliğ</dt>
              <dd className="num">{gunYaz(sonuc.teblig)}</dd>
              <dt>Kural</dt>
              <dd>{secilen ? `Kural: ${secilen.ad}` : ""}</dd>
              {sonuc.tartismali ? (
                <>
                  <dt>Tartışmalı okuma</dt>
                  <dd className="num">{gunYaz(sonuc.tartismali.tarih)}</dd>
                </>
              ) : null}
            </dl>
            <ul>
              {sonuc.adimlar.map((adim, i) => (
                <li key={`${adim.kod}-${i}`}>{adimMetni(adim)}</li>
              ))}
            </ul>
            {sonuc.uyarilar.map((u, i) => (
              <p key={`${u.kod}-${i}`}>{hataMetni(u.kod, u.p ?? {})}</p>
            ))}
          </div>
        ) : sonuc ? (
          <p>{hataMetni(sonuc.kod, sonuc.p ?? {})}</p>
        ) : null}
        {gorunum.cumle ? <p>Yazılacak cümle: <span>{gorunum.cumle}</span>. Yazılmadı.</p> : null}
        {gorunum.birakilan ? <p>Hücredeki cümle olduğu gibi bırakıldı: <span>{gorunum.birakilan}</span></p> : null}
        {yazabilir ? null : <p role="status">{kayitSatiri({ tur: "kapali" })}</p>}
        <div className="dy-form-alt">
          <button type="button" className="btn sm" onClick={yeniden}>Yeniden hesapla</button>
          <button
            type="button"
            className="btn sm primary"
            disabled={!yazabilir || !sonuc || !hesapMi(sonuc) || !secilen || komut.calisiyor}
            title={yazabilir ? "Hesaplanan süreyi dosyaya yazar" : YAZMA}
            onClick={() => {
              if (!sonuc || !hesapMi(sonuc) || !secilen) return;
              const sayi = Number(n);
              void komut.calistir("sureBelirle", {
                kaynak: "uygulama",
                dosya: dosyaNo,
                kuralId,
                baslik: secilen.ad,
                baslangic,
                sonGun: sonuc.kanuni,
                guvenli: sonuc.guvenli,
                tebligat,
                ivedi,
                tutuklu,
                ...(secilen.n === null && Number.isInteger(sayi) && sayi > 0 ? { n: sayi, birim } : {}),
              });
            }}
          >
            Kaydet
          </button>
        </div>
        </>
        ) : null}
      </div>
    </section>
  );
}
