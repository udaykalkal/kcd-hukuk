import { useState } from "react";
import { gunYaz, hesapMi } from "../../../cekirdek/sure";
import { bugun } from "../../../cekirdek/tarih";
import { sureGorunum, type HesapSatiri } from "../../../servis/sureGorunum";
import { kayitSatiri } from "../../kayitDurumu";
import { useKomut, useOturum } from "../../kancalar";
import { SureAlanlari, SureSonucu, useSureHesap } from "./SureHesap";

const YAZMA = "Yazma kapalı. Bir kopya revizyon kontrolünü kanıtlayana kadar yazılmaz.";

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
  const h = useSureHesap(simdi);
  const o = useOturum();
  const komut = useKomut();
  const yazabilir = o.magaza !== null && o.profil !== null;
  const gun = bugun(simdi);
  const { sonuc, secilen } = h;
  const ek: HesapSatiri | null = sonuc && hesapMi(sonuc) && secilen ? { sonGun: sonuc.kanuni, baslik: secilen.ad } : null;
  const gorunum = sureGorunum(sureler, dosyaNo, gun, sureli, ek, tur);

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
        <SureAlanlari h={h} />
        <SureSonucu h={h} />
        {gorunum.cumle ? <p>Yazılacak cümle: <span>{gorunum.cumle}</span>. Yazılmadı.</p> : null}
        {gorunum.birakilan ? <p>Hücredeki cümle olduğu gibi bırakıldı: <span>{gorunum.birakilan}</span></p> : null}
        {yazabilir ? null : <p role="status">{kayitSatiri({ tur: "kapali" })}</p>}
        <div className="dy-form-alt">
          <button type="button" className="btn sm" onClick={h.hesapla}>Yeniden hesapla</button>
          <button
            type="button"
            className="btn sm primary"
            disabled={!yazabilir || !sonuc || !hesapMi(sonuc) || !secilen || komut.calisiyor}
            title={yazabilir ? "Hesaplanan süreyi dosyaya yazar" : YAZMA}
            onClick={() => {
              const girdi = h.girdi(dosyaNo);
              if (girdi) void komut.calistir("sureBelirle", girdi);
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
