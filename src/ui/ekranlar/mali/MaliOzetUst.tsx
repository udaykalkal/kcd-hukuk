import { useMemo, useState } from "react";
import { ayaGore, maliOzet, satirlar as maliSatirlari } from "../../../alan/mali/sorgular";
import { gelirKartlari } from "../../../alan/mali/sorguPano";
import type { MaliGirdi, MaliSecenek, Secim } from "../../../alan/mali/tip";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { Ikon } from "../../app/Ikon";
import { BasHarfler, Dugme, Kutucuk, Rozet, SayiRozeti, tintOf } from "../../ds";
import { ayMetni, YilGrafik, type GrafikModu } from "./MaliKartlar";
import { yilBasiKarsilastirma, yilinAylari } from "./yilGrafik";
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
  const [mod, setMod] = useState<GrafikModu>("yil");
  const yil = secenek.simdi.slice(0, 4);
  const ytd = useMemo(() => yilBasiKarsilastirma(aylar), [aylar]);
  const [kapali, setKapali] = useKapali();
  const secilen = aylar.find((a) => a.ay === secili) ?? null;
  const uyariVar = uyarilar.gelirEs + uyarilar.masrafEs + uyarilar.tarihsiz + uyarilar.makbuz + uyarilar.sayilmayan > 0;
  const toplamKalan = borclular.reduce((t, b) => t + b.kalan, 0);
  const yuzde = kart.donem.yuzde;
  const net = ozet.tahsilat.net;
  const buyuk = paraVar(net) ? paraMetni(net) : kurusMetni(0);
  const yilAdi = donemAdi(donem);
  const netKalan = lira(net) - ozet.masraf.gider;
  const bagsizKart = baglanmamis.length > 0 || uyariVar ? (
    <section className={`card mali-b-kart${kapali ? " mali-b-kapali" : ""}`} aria-label="Dosyaya bağlanmamış kayıtlar">
      <div className="mali-b-bas"><button type="button" className="mali-b-kunye" aria-expanded={!kapali} onClick={() => setKapali(!kapali)}><h3><Ikon ad={kapali ? "chevR" : "chevD"} sm />Dosyaya bağlanmamış kayıtlar</h3>{baglanmamis.length > 0 ? <SayiRozeti n={baglanmamis.length} ton="orange" /> : null}</button></div>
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
  ) : null;
  // the card of unlinked records stays in ONE place of the tree (so folding keeps the keyboard focus); the grid moves it
  return (
    <div className={`mali-b${borclular.length > 0 || !anlasmaOkundu ? "" : " sagsiz"}${kapali ? " bagsiz-kapali" : ""}`}>
      <section className="card mali-b-sol" aria-label="Tahsil edilen">
        <div className="mali-b-ust"><Kutucuk ikon="coins" ton="green" /><span className="mali-b-ad">{yilAdi.charAt(0).toLocaleUpperCase("tr")}{yilAdi.slice(1)} tahsil edilen</span></div>
        <button type="button" className="mali-b-rakam-d" title="Kayıtları aç" aria-label={`Net · ${ozet.tahsilat.adet} kayıt ${buyuk}`} onClick={onNet}><span className="mali-b-rakam num">{buyuk}</span></button>
        <div className="mali-b-alt">
          {(() => {
            const y = mod === "karsilastir" ? ytd.yuzde : yuzde;
            return y !== null ? <Rozet ton={y >= 0 ? "green" : "orange"}>{y < 0 ? "−" : ""}%{Math.abs(y)} geçen yıla göre</Rozet> : null;
          })()}
          {ozet.masraf.gider > 0 ? <span className="mali-b-not num">masraf {kurusMetni(ozet.masraf.gider)} · net {kurusMetni(netKalan)}</span> : null}
        </div>
        {mod === "karsilastir" ? <p className="mali-b-ay-not num">{yil}: {kurusMetni(ytd.bu)} · {Number(yil) - 1} aynı dönem: {kurusMetni(ytd.onceki)}</p> : null}
        {secilen ? <p className="mali-b-ay-not num">{ayMetni(secilen, mod, yil)}</p> : null}
        <YilGrafik aylar={aylar} secili={secili} onSec={onAy} mod={mod} onMod={setMod} yil={yil} />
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
      {bagsizKart}
    </div>
  );
}

const KAPALI_ANAHTAR = "kcd2:mali:bagsiz-kapali";

/** Whether "Dosyaya bağlanmamış kayıtlar" is folded: kept on this device; on a phone it starts folded until the person opens it. */
function useKapali(): [boolean, (k: boolean) => void] {
  const [k, set] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem(KAPALI_ANAHTAR);
      if (v === "1" || v === "0") return v === "1";
    } catch {
      /* a private window keeps nothing */
    }
    return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(max-width: 599px)").matches;
  });
  return [
    k,
    (yeni) => {
      set(yeni);
      try {
        localStorage.setItem(KAPALI_ANAHTAR, yeni ? "1" : "0");
      } catch {
        /* a private window keeps nothing */
      }
    },
  ];
}
