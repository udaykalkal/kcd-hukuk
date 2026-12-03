import { useMemo } from "react";
import { ayaGore, maliOzet, satirlar as maliSatirlari } from "../../../alan/mali/sorgular";
import { gelirKartlari } from "../../../alan/mali/sorguPano";
import type { MaliGirdi, MaliSecenek, Secim } from "../../../alan/mali/tip";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { BasHarfler, Dugme, Kutucuk, Rozet, SayiRozeti, tintOf } from "../../ds";
import { AltiAyGrafik } from "./MaliKartlar";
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
 * year has a figure), six months in pairs, "Kalan alacak" per client and the records not tied to a file. Every number is from the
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

export function MaliOzetUst({ girdi, secenek, donem, anlasmalar, uyarilar, onAy, onBagla, onNet }: { girdi: MaliGirdi; secenek: MaliSecenek; donem: DonemId; anlasmalar: readonly AnlasmaOzeti[]; uyarilar: OzetUyarilari; onAy: (ay: string) => void; onBagla: (tur: "tahsilat" | "masraf") => void; onNet: () => void }) {
  const ozet = useMemo(() => maliOzet(girdi, secenek), [girdi, secenek]);
  const kart = useMemo(() => gelirKartlari(girdi, secenek), [girdi, secenek]);
  const aylar = useMemo(() => ayaGore(girdi, secenek).aylar.slice(-6), [girdi, secenek]);
  const borclular = useMemo(() => kalanAlacak(anlasmalar), [anlasmalar]);
  const baglanmamis = useMemo(() => {
    const t = maliSatirlari(girdi, secenek, { hedef: "tahsilat" }).filter((s) => !s.sayilmaz && s.dosyaNo === "");
    const g = maliSatirlari(girdi, secenek, { hedef: "gider" }).filter((s) => !s.sayilmaz && s.dosyaNo === "");
    return [...t, ...g].sort((a, b) => b.tarih.localeCompare(a.tarih));
  }, [girdi, secenek]);
  const uyariVar = uyarilar.gelirEs + uyarilar.masrafEs + uyarilar.tarihsiz + uyarilar.makbuz + uyarilar.sayilmayan > 0;
  const toplamKalan = borclular.reduce((t, b) => t + b.kalan, 0);
  const yuzde = kart.donem.yuzde;
  const net = ozet.tahsilat.net;
  const buyuk = paraVar(net) ? paraMetni(net) : kurusMetni(0);
  const yilAdi = donemAdi(donem);
  const netKalan = lira(net) - ozet.masraf.gider;
  return (
    <div className="mali-b">
      <section className="card mali-b-sol" aria-label="Tahsil edilen">
        <div className="mali-b-ust"><Kutucuk ikon="coins" ton="green" /><span className="mali-b-ad">{yilAdi.charAt(0).toLocaleUpperCase("tr")}{yilAdi.slice(1)} tahsil edilen</span></div>
        <button type="button" className="mali-b-rakam-d" title="Kayıtları aç" aria-label={`Net · ${ozet.tahsilat.adet} kayıt ${buyuk}`} onClick={onNet}><span className="mali-b-rakam num">{buyuk}</span></button>
        <div className="mali-b-alt">
          {yuzde !== null ? <Rozet ton={yuzde >= 0 ? "green" : "orange"}>{yuzde < 0 ? "−" : ""}%{Math.abs(yuzde)} geçen yıla göre</Rozet> : null}
          {ozet.masraf.gider > 0 ? <span className="mali-b-not num">masraf {kurusMetni(ozet.masraf.gider)} · net {kurusMetni(netKalan)}</span> : null}
        </div>
        <AltiAyGrafik aylar={aylar} onSec={onAy} />
      </section>
      <div className="mali-b-sag">
        {borclular.length > 0 ? (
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
        {baglanmamis.length > 0 || uyariVar ? (
          <section className="card mali-b-kart" aria-label="Dosyaya bağlanmamış kayıtlar">
            <div className="mali-b-bas"><h3>Dosyaya bağlanmamış kayıtlar</h3>{baglanmamis.length > 0 ? <SayiRozeti n={baglanmamis.length} ton="orange" /> : null}</div>
            <ul className="mali-b-liste">
              {baglanmamis.slice(0, 3).map((s) => (
                <li key={s.id} className="mali-b-satir mali-b-es">
                  <Kutucuk ikon={s.tur === "Masraf" ? "masraf" : "coins"} ton={s.tur === "Masraf" ? "orange" : "green"} />
                  <span className="mali-b-metin">
                    <span className="mali-b-baslik">{s.aciklama || (s.tur === "Masraf" ? "Masraf" : "Tahsilat")}</span>
                    <span className="mali-b-meta num">{[gunMetni(s.tarih, s.ay), paraMetni({ [s.kod]: s.tutar })].filter(Boolean).join(" · ")}</span>
                  </span>
                  <Dugme tur="acik" kucuk onClick={() => onBagla(s.tur === "Masraf" ? "masraf" : "tahsilat")}>Dosyaya bağla</Dugme>
                </li>
              ))}
            </ul>
            {uyariVar ? (
              <ul className="mali-b-uyari" aria-label="Dikkat">
                {uyarilar.gelirEs > 0 ? <li><a className="btn link" href={uyarilar.gelirAdres}>Gelirde {uyarilar.gelirEs} eşleşmemiş · tüm yıllar</a></li> : null}
                {uyarilar.masrafEs > 0 ? <li><a className="btn link" href={uyarilar.masrafAdres}>Masrafta {uyarilar.masrafEs} eşleşmemiş · tüm yıllar</a></li> : null}
                {uyarilar.tarihsiz > 0 ? <li><button type="button" className="btn link" title="Yalnız “Tümü” döneminde sayılırlar." onClick={uyarilar.ac("Tarihi okunamayan kayıtlar", { hedef: "tarihsiz" })}>{uyarilar.tarihsiz} kayıtta tarih okunamadı</button></li> : null}
                {uyarilar.makbuz > 0 ? <li><button type="button" className="btn link" onClick={uyarilar.ac("e-SMM kesilmemiş", { hedef: "esmmKesilmemis" })}>Makbuz takibi · {uyarilar.makbuz} tahsilat</button></li> : null}
                {uyarilar.sayilmayan > 0 ? <li><button type="button" className="btn link" title="Silinmiş, iptal ya da iade edilmiş kayıtlar hiçbir rakamda sayılmaz." onClick={uyarilar.ac("Sayılmayan kayıtlar", { hedef: "sayilmayan" })}>{uyarilar.sayilmayan} kayıt sayılmıyor</button></li> : null}
              </ul>
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
