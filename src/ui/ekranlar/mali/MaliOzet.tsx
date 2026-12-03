import { useEffect, useMemo, useState } from "react";
import { ayHareketleri, maliOzet, sorumluyaGore } from "../../../alan/mali/sorgular";
import type { MaliGirdi, MaliSecenek, Secim } from "../../../alan/mali/tip";
import { Kart, SayfaliListe } from "../../ds";
import { Ikon } from "../../app/Ikon";
import { useEslesmemisTurSayisi } from "../ortak/EslesmemisDugmesi";
import { Grup, Sayi } from "./MaliKartlar";
import { MaliOzetUst, type AnlasmaOzeti } from "./MaliOzetUst";
import { Tutar, SatirlarPenceresi, muvAdresi } from "./MaliOrtak";
import { ayAdi, durumAdresi, gunMetni, type MaliDurum } from "./maliDurum";

interface Acik {
  baslik: string;
  secim: Secim;
}

/**
 * Mali › Özet (`mali-B.png`): the one block of `MaliOzetUst` and nothing else. Each fact is said once: the collected figure
 * (a button that opens its rows), the six months, Kalan alacak, and the records that wait (the notices are lines of that card).
 * The figures that belong elsewhere live in their tabs: brüt, KDV, stopaj and makbuz in Gelir, yansıtılan masraf in Masraf, the
 * instalments in Anlaşmalar, "Sorumluya göre" in Müvekkile göre.
 */
export function MaliOzet({ girdi, secenek, bos, durum, anlasmalar = [], anlasmaOkundu = true, onBagla }: { girdi: MaliGirdi; secenek: MaliSecenek; bos: boolean; durum: MaliDurum; anlasmalar?: readonly AnlasmaOzeti[]; /** False when the agreements or instalments table could not be read: the card says so instead of showing nothing owed. */ anlasmaOkundu?: boolean; onBagla?: (tur: "tahsilat" | "masraf") => void }) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const [ay, setAy] = useState<string | null>(null);
  const ozet = useMemo(() => maliOzet(girdi, secenek), [girdi, secenek]);
  // Esc clears the month filter (unless a window is open: Esc closes that first)
  useEffect(() => {
    if (!ay || acik) return undefined;
    const kapat = (e: KeyboardEvent) => { if (e.key === "Escape") setAy(null); };
    window.addEventListener("keydown", kapat);
    return () => window.removeEventListener("keydown", kapat);
  }, [ay, acik]);
  const gelirEs = useEslesmemisTurSayisi("tahsilat");
  const masrafEs = useEslesmemisTurSayisi("masraf");
  const adres = (sekme: "gelir" | "masraf") => durumAdresi({ ...durum, sekme, p: true, es: null });
  const t = ozet.tarihsiz;
  if (bos) {
    return (
      <div className="empty kartta">
        <h3>Bu dönemde ve bu süzgeçlerle kayıt yok</h3>
        <p>Dönemi ya da Filtreleri değiştirin; ya da Yeni ile ilk kaydı girin.</p>
      </div>
    );
  }
  const ac = (baslik: string, secim: Secim) => () => setAcik({ baslik, secim });
  const uyarilar = {
    gelirEs, masrafEs,
    gelirAdres: adres("gelir"), masrafAdres: adres("masraf"),
    tarihsiz: t.tahsilatAdet + t.masrafAdet,
    makbuz: ozet.esmmKesilmemis.adet,
    sayilmayan: ozet.sayilmayan,
    ac,
  };
  return (
    <div className="mali-ozet">
      <MaliOzetUst girdi={girdi} secenek={secenek} donem={durum.donem} anlasmalar={anlasmalar} anlasmaOkundu={anlasmaOkundu} uyarilar={uyarilar} secili={ay} onAy={setAy} onBagla={(tur) => onBagla?.(tur)} onNet={ac("Tahsilat (net)", { hedef: "tahsilat" })} />
      {ay ? <AyHareketleri girdi={girdi} secenek={secenek} ay={ay} onTemizle={() => setAy(null)} /> : null}
      {acik ? <SatirlarPenceresi baslik={acik.baslik} secim={acik.secim} girdi={girdi} secenek={secenek} onKapat={() => setAcik(null)} /> : null}
    </div>
  );
}

/**
 * The entries of the month picked on the chart, tahsilat and masraf together, under the cards. A quiet chip ("Eylül 2026 ✕") says
 * what filters them; ✕, the same bar again or Esc clears it.
 */
function AyHareketleri({ girdi, secenek, ay, onTemizle }: { girdi: MaliGirdi; secenek: MaliSecenek; ay: string; onTemizle: () => void }) {
  const satirlar = useMemo(() => ayHareketleri(girdi, secenek, ay), [girdi, secenek, ay]);
  return (
    <section className="card mali-ay-liste" aria-label={`${ayAdi(ay)}: kayıtlar`}>
      <div className="mali-ay-suzgec">
        <button type="button" className="mali-ay-chip" aria-label={`${ayAdi(ay)} süzgecini kaldır`} onClick={onTemizle}>{ayAdi(ay)}<Ikon ad="kapat" sm /></button>
      </div>
      <SayfaliListe
        etiket={`${ayAdi(ay)}: kayıtlar`}
        ogeler={satirlar}
        bos="Bu ayda kayıt yok."
        metin={(s) => `${s.ad} ${s.kayitNo} ${s.aciklama} ${s.dosyaNo} ${s.tur}`}
        satirlar={(sayfa) => (
          <div className="grid-box mali-tablo">
            <table className="grid" aria-label={`${ayAdi(ay)}: hareketler`}>
              <thead><tr>{["Tarih", "Tür", "Müvekkil", "Dosya", "Açıklama", "Tutar"].map((b, i) => <th key={b} className={i === 5 ? "r" : ""}><div className="th">{b}</div></th>)}</tr></thead>
              <tbody>
                {sayfa.map((s) => (
                  <tr key={s.id} className={s.sayilmaz ? "mali-sayilmaz" : ""}>
                    <td className="num">{gunMetni(s.tarih, s.ay) || "Tarih yok"}</td>
                    <td>{s.tur}{s.sayilmaz ? " (sayılmaz)" : ""}</td>
                    <td>{s.muvekkilNo ? <a href={muvAdresi(s.muvekkilNo)}>{s.ad || "Müvekkil"}</a> : s.ad}</td>
                    <td className="num">{s.dosyaNo ? <a href={`#dosyalar?k=${encodeURIComponent(s.dosyaNo)}`}>{s.dosyaNo}</a> : ""}</td>
                    <td>{s.aciklama}</td>
                    <td className="num r"><Tutar p={{ [s.kod]: s.tutar }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      />
    </section>
  );
}

/** Mali › Müvekkile göre, under the table: the responsible lawyer's tahsilat and masraf, one closed line. */
export function SorumluyaGoreKarti({ girdi, secenek }: { girdi: MaliGirdi; secenek: MaliSecenek }) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const sorumlu = useMemo(() => sorumluyaGore(girdi, secenek), [girdi, secenek]);
  const ac = (baslik: string, secim: Secim) => () => setAcik({ baslik, secim });
  if (sorumlu.satirlar.length + (sorumlu.bos ? 1 : 0) === 0) return null;
  return (
    <details className="mali-yil-karsi">
      <summary>Sorumluya göre</summary>
      <Kart baslik="Sorumluya göre" aciklama="Kaydın kendi sorumlusu, yoksa müvekkilinin sorumlusu." etiket="Sorumluya göre">
        <div className="grid-box mali-tablo">
          <table className="grid" aria-label="Sorumluya göre">
            <thead><tr><th><div className="th">Sorumlu</div></th><th className="r"><div className="th">Tahsilat</div></th><th className="r"><div className="th">Masraf</div></th></tr></thead>
            <tbody>
              {[...sorumlu.satirlar, ...(sorumlu.bos ? [sorumlu.bos] : [])].map((s) => (
                <tr key={s.anahtar}>
                  <td>{s.ad}</td>
                  <td className="num r"><button type="button" className="btn link" onClick={ac(`Tahsilat · ${s.ad}`, { hedef: "tahsilat", sorumlu: s.ad })}><Tutar p={s.tahsilat} /></button></td>
                  <td className="num r"><button type="button" className="btn link" onClick={ac(`Masraf · ${s.ad}`, { hedef: "gider", sorumlu: s.ad })}><Tutar p={s.masraf} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Kart>
      {acik ? <SatirlarPenceresi baslik={acik.baslik} secim={acik.secim} girdi={girdi} secenek={secenek} onKapat={() => setAcik(null)} /> : null}
    </details>
  );
}

/** Mali › Anlaşmalar, above the list: what is late, what falls due this month, what is open (only when there are open instalments). */
export function TaksitKartlari({ girdi, secenek }: { girdi: MaliGirdi; secenek: MaliSecenek }) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const ozet = useMemo(() => maliOzet(girdi, secenek), [girdi, secenek]);
  const ac = (baslik: string, secim: Secim) => () => setAcik({ baslik, secim });
  if (ozet.taksit.acik.adet === 0) return null;
  return (
    <>
      <Grup baslik="Taksitler">
        <Sayi ad={`Vadesi geçen · ${ozet.taksit.vadesiGecen.adet} taksit`} deger={ozet.taksit.vadesiGecen.tutar} acik={ac("Vadesi geçen taksitler", { hedef: "taksitGecen" })} />
        <Sayi ad={`Bu ay vadesi gelen · ${ozet.taksit.buAy.adet} taksit`} deger={ozet.taksit.buAy.tutar} acik={ac("Bu ay vadesi gelen taksitler", { hedef: "taksitBuAy" })} />
        <Sayi ad={`Açık taksitlerin tümü · ${ozet.taksit.acik.adet}`} deger={ozet.taksit.acik.tutar} acik={ac("Açık taksitler", { hedef: "taksitAcik" })} />
      </Grup>
      {acik ? <SatirlarPenceresi baslik={acik.baslik} secim={acik.secim} girdi={girdi} secenek={secenek} onKapat={() => setAcik(null)} /> : null}
    </>
  );
}
