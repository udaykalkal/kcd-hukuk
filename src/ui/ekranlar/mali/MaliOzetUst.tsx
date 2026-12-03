import { useMemo } from "react";
import { ayaGore, maliOzet, satirlar as maliSatirlari } from "../../../alan/mali/sorgular";
import { gelirKartlari } from "../../../alan/mali/sorguPano";
import type { MaliGirdi, MaliSecenek, Secim } from "../../../alan/mali/tip";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { BasHarfler, Kutucuk, Rozet, tintOf } from "../../ds";
import { YilCubuklari } from "./MaliKartlar";
import { BagsizSerit } from "./MaliBagsiz";
import { yilinAylari } from "./yilGrafik";
import { gunMetni, kurusMetni, lira, paraMetni, paraVar, type DonemId } from "./maliDurum";
import { donemAdi } from "./maliMetin";

/** The agreements as the page reads them (`maliGorunumu`): what is left to collect per client comes from their unpaid instalments. */
export interface AnlasmaOzeti {
  kayitNo: string;
  muvekkilNo: string;
  muvekkil: string;
  tutar: number;
  odenenOran: number;
  taksitler: readonly { no: string; vade: string; tutar: number; durum: string }[];
}

interface Borclu {
  anahtar: string;
  ad: string;
  kalan: number;
  odenen: number;
  toplam: number;
  /** "3. taksit · 15.12.2026", "Son taksit", or "" */
  siradaki: string;
  gecikti: boolean;
}

/** The clients who still owe an instalment, the biggest balance first: nothing is invented, it is the open instalments of the agreements. */
export function kalanAlacak(anlasmalar: readonly AnlasmaOzeti[]): Borclu[] {
  const h = new Map<string, Borclu & { vadeler: { no: string; vade: string }[] }>();
  for (const a of anlasmalar) {
    const acik = a.taksitler.filter((t) => t.durum !== "Ödendi");
    if (acik.length === 0) continue;
    const k = a.muvekkilNo || a.muvekkil;
    const b = h.get(k) ?? { anahtar: k, ad: gorunenTaraf(a.muvekkil) || "Müvekkil", kalan: 0, odenen: 0, toplam: 0, siradaki: "", gecikti: false, vadeler: [] };
    for (const t of a.taksitler) {
      b.toplam += t.tutar;
      if (t.durum === "Ödendi") b.odenen += t.tutar;
    }
    for (const t of acik) {
      b.kalan += t.tutar;
      b.vadeler.push({ no: t.no, vade: t.vade });
      if (t.durum === "Gecikti") b.gecikti = true;
    }
    h.set(k, b);
  }
  return [...h.values()]
    .map(({ vadeler, ...b }) => {
      const sirali = [...vadeler].sort((x, y) => (x.vade || "9").localeCompare(y.vade || "9"));
      const ilk = sirali[0];
      const metin = sirali.length === 1 ? "Son taksit" : ilk ? `${ilk.no}. taksit` : "";
      return { ...b, siradaki: ilk?.vade ? `${metin}${sirali.length === 1 ? " · " : " · "}${gunMetni(ilk.vade)}` : metin };
    })
    .sort((a, b) => b.kalan - a.kalan);
}

/**
 * Mali › Özet, the top block (`mali-B.png`): the period's collected figure with the change against last year (only when that
 * year has a figure), the year so far in pairs, "Kalan alacak" per client and the records not tied to a file. Every number is from the
 * same queries as the cards under it; amounts stay on this screen.
 */
export interface OzetUyarilari {
  gelirEs: number;
  masrafEs: number;
  gelirAdres: string;
  masrafAdres: string;
  tarihsiz: number;
  makbuz: number;
  sayilmayan: number;
  ac: (baslik: string, secim: Secim) => () => void;
}

export function MaliOzetUst({ girdi, secenek, donem, anlasmalar, anlasmaOkundu = true, uyarilar, secili, onAy, onBagla, onNet }: { secili: string | null; girdi: MaliGirdi; secenek: MaliSecenek; donem: DonemId; anlasmalar: readonly AnlasmaOzeti[]; anlasmaOkundu?: boolean; uyarilar: OzetUyarilari; onAy: (ay: string | null) => void; onBagla: (tur: "tahsilat" | "masraf") => void; onNet: () => void }) {
  const ozet = useMemo(() => maliOzet(girdi, secenek), [girdi, secenek]);
  const kart = useMemo(() => gelirKartlari(girdi, secenek), [girdi, secenek]);
  const aylar = useMemo(() => {
    const yil = secenek.simdi.slice(0, 4);
    return yilinAylari(ayaGore(girdi, { ...secenek, bas: `${yil}-01-01`, bit: `${yil}-12-31` }).aylar, secenek.simdi);
  }, [girdi, secenek]);
  const borclular = useMemo(() => kalanAlacak(anlasmalar), [anlasmalar]);
  const baglanmamis = useMemo(() => {
    const t = maliSatirlari(girdi, secenek, { hedef: "tahsilat" }).filter((s) => !s.sayilmaz && s.dosyaNo === "");
    const g = maliSatirlari(girdi, secenek, { hedef: "gider" }).filter((s) => !s.sayilmaz && s.dosyaNo === "");
    return [...t, ...g].sort((a, b) => b.tarih.localeCompare(a.tarih));
  }, [girdi, secenek]);
  const yil = secenek.simdi.slice(0, 4);
  const toplamKalan = borclular.reduce((t, b) => t + b.kalan, 0);
  const yuzde = kart.donem.yuzde;
  const net = ozet.tahsilat.net;
  const buyuk = paraVar(net) ? paraMetni(net) : kurusMetni(0);
  const yilAdi = donemAdi(donem);
  const netKalan = lira(net) - ozet.masraf.gider;
  // option A (2.22): the records not tied to a file are one line above the chart; with none, nothing is drawn
  return (
    <div className="mali-b-kok">
    <BagsizSerit kayitlar={baglanmamis} uyarilar={uyarilar} onBagla={onBagla} />
    <div className={`mali-b${borclular.length > 0 || !anlasmaOkundu ? "" : " sagsiz"}`}>
      <section className="card mali-b-sol" aria-label="Tahsil edilen">
        <div className="mali-b-ust"><Kutucuk ikon="coins" ton="green" /><span className="mali-b-ad">{yilAdi.charAt(0).toLocaleUpperCase("tr")}{yilAdi.slice(1)} tahsil edilen</span></div>
        <button type="button" className="mali-b-rakam-d" title="Kayıtları aç" aria-label={`Net · ${ozet.tahsilat.adet} kayıt ${buyuk}`} onClick={onNet}><span className="mali-b-rakam num">{buyuk}</span></button>
        <div className="mali-b-alt">
          {yuzde !== null ? <Rozet ton={yuzde >= 0 ? "green" : "orange"}>{yuzde < 0 ? "−" : ""}%{Math.abs(yuzde)} geçen yıla göre</Rozet> : null}
          {ozet.masraf.gider > 0 ? <span className="mali-b-not num">masraf {kurusMetni(ozet.masraf.gider)} · net {kurusMetni(netKalan)}</span> : null}
        </div>
        <YilCubuklari aylar={aylar} secili={secili} onSec={onAy} yil={yil} />
      </section>
        {!anlasmaOkundu ? (
          <section className="card mali-b-kart" aria-label="Kalan alacak">
            <div className="mali-b-bas"><h3>Kalan alacak</h3></div>
            <p className="small muted" role="status">Anlaşma ya da taksit tablosu okunamadı; kalan alacak gösterilemiyor.</p>
          </section>
        ) : borclular.length > 0 ? (
          <section className="card mali-b-kart" aria-label="Kalan alacak">
            <div className="mali-b-bas"><h3>Kalan alacak</h3><span className="mali-b-toplam num">{kurusMetni(toplamKalan)}</span></div>
            <ul className="mali-b-liste">
              {borclular.slice(0, 5).map((b) => {
                const yuzdeOdenen = b.toplam > 0 ? Math.round((b.odenen * 100) / b.toplam) : 0;
                return (
                  <li key={b.anahtar} className="mali-b-satir">
                    <BasHarfler ad={b.ad} ton={tintOf(b.anahtar)} />
                    <span className="mali-b-metin">
                      <span className="mali-b-baslik">{b.ad}</span>
                      <span className="mali-b-meta">{b.siradaki}</span>
                      <span className="mali-b-cubuk" role="img" aria-label={`Ödenen %${yuzdeOdenen}`}><i className={b.gecikti ? "gecikti" : ""} style={{ width: `${Math.max(3, yuzdeOdenen)}%` }} /></span>
                    </span>
                    <span className="mali-b-tutar">
                      <span className="num">{kurusMetni(b.kalan)}</span>
                      {b.gecikti ? <Rozet ton="red">Gecikti</Rozet> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
    </div>
    </div>
  );
}
