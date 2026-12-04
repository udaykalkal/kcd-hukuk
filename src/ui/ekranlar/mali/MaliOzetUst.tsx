import { useMemo } from "react";
import { ayaGore, maliOzet, satirlar as maliSatirlari } from "../../../alan/mali/sorgular";
import { gelirKartlari } from "../../../alan/mali/sorguPano";
import type { MaliGirdi, MaliSecenek, Secim } from "../../../alan/mali/tip";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { BasHarfler, Kutucuk, RakamKarti, RakamKutusu, Rozet, tintOf } from "../../ds";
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
 * Mali › Özet, the top block: the totals in a row (collected, with the change against last year only when that year has a
 * figure; masraf and net only when there is a masraf; kalan alacak only when something is owed), the year's months,
 * who still owes and the records not tied to a file. Every number is from the
 * same queries as the cards under it; amounts stay on this screen.
 */
export interface OzetUyarilari {
  gelirEs: number;
  masrafEs: number;
  gelirAdres: string;
  masrafAdres: string;
  tarihsiz: number;
  sayilmayan: number;
  ac: (baslik: string, secim: Secim) => () => void;
}

export function MaliOzetUst({ girdi, secenek, donem, anlasmalar, anlasmaOkundu = true, uyarilar, secili, onAy, onNet }: { secili: string | null; girdi: MaliGirdi; secenek: MaliSecenek; donem: DonemId; anlasmalar: readonly AnlasmaOzeti[]; anlasmaOkundu?: boolean; uyarilar: OzetUyarilari; onAy: (ay: string | null) => void; onNet: () => void }) {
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
  // the first figure's tile: one amount large (lira when there is any), the other currencies on the line under it
  const [anaTutar = buyuk, ...digerTutarlar] = buyuk.split(" · ");
  const yilAdi = donemAdi(donem);
  const baslik = `${yilAdi.charAt(0).toLocaleUpperCase("tr")}${yilAdi.slice(1)} tahsil edilen`;
  const netKalan = lira(net) - ozet.masraf.gider;
  // option A (2.22): the records not tied to a file are one line above the chart; with none, nothing is drawn
  return (
    <div className="mali-b-kok">
    <BagsizSerit kayitlar={baglanmamis} uyarilar={uyarilar} />
    <div className="mali-toplamlar">
    <RakamKarti etiket="Toplamlar">
      <button type="button" className="rk-kutu" title="Kayıtları aç" onClick={onNet}>
        {/* the button's name is what it shows, after what it opens */}
        <span className="sr-only">{`Net · ${ozet.tahsilat.adet} kayıt `}</span>
        <span className="rk-ad">{baslik}</span>
        <span className="rk-deger num">{anaTutar}</span>
        {digerTutarlar.length > 0 || yuzde !== null ? (
          <span className="rk-alt mali-alt">
            {digerTutarlar.length > 0 ? <span className="num">ayrıca {digerTutarlar.join(" · ")}</span> : null}
            {yuzde !== null ? <Rozet ton={yuzde >= 0 ? "green" : "orange"}>{yuzde < 0 ? "−" : ""}%{Math.abs(yuzde)} geçen yıla göre</Rozet> : null}
          </span>
        ) : null}
      </button>
      {ozet.masraf.gider > 0 ? (
        <>
          <RakamKutusu ad="Masraf" deger={kurusMetni(ozet.masraf.gider)} baslik="Kayıtları aç" onClick={uyarilar.ac("Masraf", { hedef: "gider" })} />
          <RakamKutusu ad="Net" deger={kurusMetni(netKalan)} alt="tahsilat − masraf" ton={netKalan < 0 ? "bad" : undefined} />
        </>
      ) : null}
      {anlasmaOkundu && borclular.length > 0 ? <RakamKutusu ad="Kalan alacak" deger={kurusMetni(toplamKalan)} alt={`${borclular.length} müvekkil`} /> : null}
    </RakamKarti>
    </div>
    <div className={`mali-b${borclular.length > 0 || !anlasmaOkundu ? "" : " sagsiz"}`}>
      <section className="card mali-b-sol" aria-label="Aylara göre tahsilat">
        <div className="mali-b-ust"><Kutucuk ikon="coins" ton="green" /><span className="mali-b-ad">Aylara göre tahsilat</span></div>
        <YilCubuklari aylar={aylar} secili={secili} onSec={onAy} yil={yil} />
      </section>
        {!anlasmaOkundu ? (
          <section className="card mali-b-kart" aria-label="Kalan alacak">
            <div className="mali-b-bas"><h3>Kalan alacak</h3></div>
            <p className="small muted" role="status">Anlaşma ya da taksit tablosu okunamadı; kalan alacak gösterilemiyor.</p>
          </section>
        ) : borclular.length > 0 ? (
          <section className="card mali-b-kart" aria-label="Kalan alacak">
            <div className="mali-b-bas"><h3>Kimden alacak var</h3></div>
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
