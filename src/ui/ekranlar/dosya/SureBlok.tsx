import { useState } from "react";
import { sureNolulari } from "../../../alan/kayit/sorgular";
import { gunYaz, hesapMi } from "../../../cekirdek/sure";
import { bugun } from "../../../cekirdek/tarih";
import { sureGorunum, type HesapSatiri } from "../../../servis/sureGorunum";
import { kayitSatiri } from "../../kayitDurumu";
import { Bolum, BolumBos, Dugme, Rozet } from "../../ds";
import { KayitSatiri } from "./KayitSatiri";
import { useKomut, useOturum } from "../../kancalar";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { TakvimSecimi, takvimBaslangici, takvimIstegi } from "../ortak/TakvimSecimi";
import { SureAlanlari, SureSonucu, useSureHesap } from "./SureHesap";
import { reddedildi } from "../../../oturum/kayitSonucu";

const YAZMA = "Süreyi kaydetmek için önce büroyu açın ve adınızı seçin.";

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
  geriAlinan,
  akilliGizle = false,
}: {
  /** The file page already has the smart button in its header: the row does not repeat it. */
  akilliGizle?: boolean;
  /** On the dosya page the calculator stays folded until the lawyer asks for it ("Süre ekle"). */
  kapaliBasla?: boolean;
  dosyaNo: string;
  sureli: string;
  sureler: string[][] | undefined;
  /** Rows of undone süreler: only so their old "Süreli iş" sentence is known as the program's own. */
  geriAlinan?: string[][] | undefined;
  simdi: Date;
  tur?: DosyaTuru;
}) {
  const [formAcik, setFormAcik] = useState(!kapaliBasla);
  // a süre marked done here stays in the list, struck through, until the page is left
  const [yapilan, setYapilan] = useState<Readonly<Record<string, { baslik: string; gun: string }>>>({});
  const h = useSureHesap(simdi);
  const [takvim, setTakvim] = useState(() => takvimBaslangici("sure"));
  const o = useOturum();
  const komut = useKomut();
  const yazabilir = o.magaza !== null && o.profil !== null;
  const gun = bugun(simdi);
  const { sonuc, secilen } = h;
  const ek: HesapSatiri | null = sonuc && hesapMi(sonuc) && secilen ? { sonGun: sonuc.kanuni, baslik: secilen.ad } : null;
  const ham = sureGorunum(sureler, dosyaNo, gun, sureli, ek, tur, geriAlinan);
  const gorunum = { ...ham, acik: sureNolulari(ham.acik, sureler, dosyaNo) };

  return (
    <Bolum
      baslik="Süre"
      etiket="Süre"
      eylemler={kapaliBasla ? <Dugme tur="cerceveli" onClick={() => setFormAcik(!formAcik)}>{formAcik ? "Hesabı kapat" : "Süre ekle"}</Dugme> : null}
    >
        {gorunum.okundu ? (
          gorunum.salt ? (
            <BolumBos>Süre listesi okundu; yinelenen başlık yüzünden kayıt gösterilmez.</BolumBos>
          ) : gorunum.acik.length || Object.keys(yapilan).length ? (
            <ul className="lk-l">
              {gorunum.acik.map((s) => (
                <KayitSatiri
                  key={s.kayitNo || s.baslik}
                  sinif="ke-satir"
                  ipucu={s.kayitNo || undefined}
                  ton="sure"
                  baslik={s.baslik}
                  alt={<><span className="num">{gunYaz(s.guvenli)}</span>{s.guvenli === s.sonGun ? " · Son gün aynı" : ` · Son gün ${gunYaz(s.sonGun)}`}</>}
                  sag={<Rozet ton={s.kalanGun <= 3 ? "red" : s.kalanGun <= 7 ? "orange" : "blue"}>{s.kalanGun < 0 ? `${-s.kalanGun} gün geçti` : s.kalanGun === 0 ? "Bugün son gün" : `${s.kalanGun} gün kaldı`}</Rozet>}
                  eylemler={s.kayitNo ? <KayitEylemleri tur="sure" akilliEylemiGizle={akilliGizle} kayitNo={s.kayitNo} baslik={s.baslik} dosya={dosyaNo} simdi={simdi} onDegisti={(r) => r === "tamam" && setYapilan((m) => ({ ...m, [s.kayitNo]: { baslik: s.baslik, gun } }))} /> : null}
                />
              ))}
              {Object.entries(yapilan).filter(([no]) => !gorunum.acik.some((s) => s.kayitNo === no)).map(([no, y]) => (
                <KayitSatiri key={no} sinif="ke-satir ke-bitti-satir bitti" ton="sure" baslik={y.baslik} alt={`Yapıldı ${y.gun.slice(8, 10)}.${y.gun.slice(5, 7)}`} />
              ))}
            </ul>
          ) : (
            <BolumBos>Bu dosyada açık süre yok.</BolumBos>
          )
        ) : (
          <BolumBos>Süre listesi şu an gösterilemiyor.</BolumBos>
        )}
        {yazabilir ? null : <BolumBos>{YAZMA}</BolumBos>}
        {formAcik ? (
        <>
        <SureAlanlari h={h} />
        <SureSonucu h={h} />
        {gorunum.cumle ? <p>Dosyanın “Süreli iş” alanı: <span>{gorunum.cumle}</span>{ek && !gorunum.cumle.startsWith(gunYaz(ek.sonGun)) ? " (dosyadaki en yakın süre)" : ""}. Yazılmadı.</p> : null}
        {gorunum.birakilan ? <p>Dosyadaki cümle olduğu gibi bırakıldı: <span>{gorunum.birakilan}</span></p> : null}
        {yazabilir ? null : <p role="status">{kayitSatiri({ tur: "kapali" })}</p>}
        <TakvimSecimi tur="sure" dosya={dosyaNo} gun="x" sorumlu={o.profil?.kisa ?? ""} deger={takvim} onDegis={setTakvim} />
        <div className="dy-form-alt">
          <button type="button" className="btn sm" onClick={h.hesapla}>Yeniden hesapla</button>
          <button
            type="button"
            className="btn sm"
            disabled={!yazabilir || !sonuc || !hesapMi(sonuc) || !secilen || komut.calisiyor}
            title={yazabilir ? (h.tebligEksik ? "Tebliğ türünü seçin." : "Hesaplanan süreyi dosyaya yazar") : YAZMA}
            onClick={() => {
              const girdi = h.girdi(dosyaNo);
              if (!girdi) return;
              void komut.calistir("sureBelirle", { ...girdi, takvim: takvimIstegi("sure", takvim, true) as string }).then((y) => {
                if (!y || reddedildi(y)) return;
                // saved: the calculator is cleared and, on the dosya page, folded again
                h.sifirla();
                if (kapaliBasla) setFormAcik(false);
              });
            }}
          >
            Kaydet
          </button>
        </div>
        </>
        ) : null}
    </Bolum>
  );
}
