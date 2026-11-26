import { trKarsilastir } from "../../../cekirdek/sirala";
import { useMemo, useState, type ReactNode } from "react";
import { ayaGore, grupla, paraBirlestir } from "../../../alan/mali/sorgular";
import type { AyaSatiri, GrupSatiri, MaliGirdi, MaliSecenek, Para, Secim } from "../../../alan/mali/tip";
import { csvMetni } from "../../../cekirdek/csv";
import { FiltreCipleri, etkinFiltreler } from "../ortak/FiltrePaneli";
import { Kapsul, ListeKarti, ListeSatiri, type ListeTon } from "../../ds";
import { useDar } from "../../kancalar";
import { ListeCubugu } from "../ortak/ListeCubugu";
import { DonemSecici, MaliFiltre, MaliKilit, SatirlarPenceresi, Tutar, csvIndir, filtreGruplari, muvAdresi } from "./MaliOrtak";
import { ayAdi, kurusMetni, lira, paraMetni, sonMetni, type ChipId, type GorunumId, type MaliDurum } from "./maliDurum";

type Ozel = "toplam" | "bos" | undefined;
interface Kolon<R> {
  id: string;
  ad: string;
  sag?: boolean;
  deger: (r: R) => number | string;
  hucre: (r: R, ozel: Ozel) => ReactNode;
  csv: (r: R) => string;
}
/** A table row as a row of a list (a phone): the first column is the title, the others the grey line, the main amount the capsule. */
interface KartSatiri {
  baslik: string;
  alt: string;
  sag: string;
  ton: ListeTon;
  href?: string;
}
interface Gorunum<R> {
  kolonlar: Kolon<R>[];
  kart: (r: R, ozel: Ozel) => KartSatiri;
  satirlar: R[];
  bos: R | null;
  toplam: R;
  anahtar: (r: R) => string;
  ad: (r: R) => string;
  bosAdi: string;
}
interface Acik {
  baslik: string;
  secim: Secim;
}

const SIRA_ADI: Record<GorunumId, string> = { muvekkil: "Müvekkile göre", dosya: "Dosyaya göre", ay: "Aya göre" };
const SAYIM_ADI: Record<GorunumId, string> = { muvekkil: "müvekkil", dosya: "dosya", ay: "ay" };
const CHIPLER: { id: ChipId; ad: string }[] = [
  { id: "hepsi", ad: "Tümü" },
  { id: "borclu", ad: "Borçlu" },
  { id: "alacakli", ad: "Alacaklı" },
  { id: "hareketsiz", ad: "Hareketsiz" },
];

/**
 * Mali › Müvekkile göre: one table with three views (müvekkil, dosya, ay) in the list's own look: search, chips (borçlu,
 * alacaklı, hareketsiz), Filtreler, sort by any column, the Eşleşmemiş row last, the totals row pinned. A figure opens the rows
 * behind it; "CSV indir" saves what the table shows.
 */
export function MaliTablo({ girdi, secenek, durum, guncelle, bugun }: { girdi: MaliGirdi; secenek: MaliSecenek; durum: MaliDurum; guncelle: (k: Partial<MaliDurum>) => void; bugun: string }) {
  const [acik, setAcik] = useState<Acik | null>(null);
  const ac = (baslik: string, secim: Secim) => (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    setAcik({ baslik, secim });
  };
  const g = durum.gorunum;

  const grupGorunumu = (tur: "muvekkil" | "dosya"): Gorunum<GrupSatiri> => {
    const r = grupla(girdi, secenek, tur);
    const sayi = (id: string, ad: string, hedef: Secim["hedef"], deger: (x: GrupSatiri) => number, p: (x: GrupSatiri) => Para | number): Kolon<GrupSatiri> => ({
      id,
      ad,
      sag: true,
      deger,
      hucre: (x, ozel) => {
        const v = p(x);
        return ozel === "toplam" || (typeof v === "number" ? v === 0 : Object.keys(v).length === 0) ? <Tutar p={v} /> : (
          <button type="button" className="btn link" onClick={ac(`${ad} · ${x.ad}`, { hedef, ...(tur === "muvekkil" ? { muvekkil: x.anahtar } : { dosya: x.anahtar }) })}><Tutar p={v} /></button>
        );
      },
      csv: (x) => (typeof p(x) === "number" ? kurusMetni(p(x) as number) : paraMetni(p(x) as Para)),
    });
    const adKolonu: Kolon<GrupSatiri> = {
      id: "ad",
      ad: tur === "muvekkil" ? "Müvekkil" : "Dosya",
      deger: (x) => x.ad.toLocaleLowerCase("tr"),
      hucre: (x, ozel) => {
        if (ozel === "toplam") return <strong>Toplam</strong>;
        if (ozel === "bos") return tur === "muvekkil" ? <a className="mali-es-baglanti" href="#mali?s=eslesmemis">Eşleşmemiş — eşleştir</a> : <span>{x.ad}</span>;
        return tur === "muvekkil" ? <a href={muvAdresi(x.muvekkilNo || x.anahtar)}>{x.ad}</a> : <a href={`#dosyalar?k=${encodeURIComponent(x.ad)}`}>{x.ad}</a>;
      },
      csv: (x) => x.ad,
    };
    const tumKolonlar: Kolon<GrupSatiri>[] = [
      adKolonu,
      ...(tur === "dosya" ? [{ id: "muvekkil", ad: "Müvekkil", deger: (x: GrupSatiri) => x.altAd.toLocaleLowerCase("tr"), hucre: (x: GrupSatiri) => (x.altAd ? <a href={muvAdresi(x.muvekkilNo)}>{x.altAd}</a> : ""), csv: (x: GrupSatiri) => x.altAd }] : []),
      sayi("tahsilat", "Tahsilat", "tahsilat", (x) => lira(x.tahsilat), (x) => x.tahsilat),
      sayi("masraf", "Masraf", "gider", (x) => x.masraf, (x) => x.masraf),
      sayi("yansitilan", "Yansıtılan", "yansitilan", (x) => x.yansitilan, (x) => x.yansitilan),
      sayi("avans", "Tahsil edilen masraf", "tahsilEdilen", (x) => x.tahsilEdilenMasraf, (x) => x.tahsilEdilenMasraf),
      { id: "bakiye", ad: "Bakiye", sag: true, deger: (x) => x.bakiye, hucre: (x) => (x.bakiye < 0 ? <span className="num mali-eksi">{kurusMetni(x.bakiye)} borçlu</span> : <Tutar p={x.bakiye} />), csv: (x) => kurusMetni(x.bakiye) },
      sayi("taksit", "Açık taksit", "taksitAcik", (x) => lira(x.acikTaksit.tutar), (x) => x.acikTaksit.tutar),
      { id: "son", ad: "Son işlem", deger: (x) => x.sonIslem, hucre: (x) => <span className="num">{sonMetni(x.sonIslem)}</span>, csv: (x) => sonMetni(x.sonIslem) },
      ...(tur === "muvekkil" ? [{ id: "dosya", ad: "Açık dosya", sag: true, deger: (x: GrupSatiri) => x.acikDosya, hucre: (x: GrupSatiri, ozel: Ozel) => <span className="num">{ozel !== "bos" ? x.acikDosya : ""}</span>, csv: (x: GrupSatiri) => String(x.acikDosya) }] : []),
    ];
    // "Yansıtılan" equal to "Masraf" on every row says nothing twice: the column waits until the office records costs it does not pass on
    const yansitilanAyni = [...r.satirlar, ...(r.bos ? [r.bos] : [])].every((x) => x.yansitilan === x.masraf);
    const kolonlar = tumKolonlar.filter((k) => !(yansitilanAyni && k.id === "yansitilan"));
    const kart = (x: GrupSatiri, ozel: Ozel): KartSatiri => ({
      baslik: ozel === "toplam" ? "Toplam" : ozel === "bos" ? (tur === "muvekkil" ? "Eşleşmemiş — eşleştir" : "Dosyasız") : x.ad,
      alt: [tur === "dosya" && ozel === undefined ? x.altAd : "", `Tahsilat ${paraMetni(x.tahsilat)}`, `Masraf ${kurusMetni(x.masraf)}`].filter((m) => m !== "" && !m.endsWith("—")).join(" · "),
      sag: x.bakiye < 0 ? `${kurusMetni(x.bakiye)} borçlu` : kurusMetni(x.bakiye),
      ton: x.bakiye < 0 ? "kiremit" : "tas",
      ...(ozel === "bos" ? (tur === "muvekkil" ? { href: "#mali?s=eslesmemis" } : {}) : ozel === undefined ? { href: tur === "muvekkil" ? muvAdresi(x.muvekkilNo || x.anahtar) : `#dosyalar?k=${encodeURIComponent(x.ad)}` } : {}),
    });
    return { kolonlar, kart, satirlar: r.satirlar, bos: r.bos, toplam: r.toplam, anahtar: (x) => x.anahtar, ad: (x) => `${x.ad} ${x.altAd}`, bosAdi: tur === "muvekkil" ? "Eşleşmemiş" : "Dosyasız" };
  };

  const ayGorunumu = (): Gorunum<AyaSatiri> => {
    const r = ayaGore(girdi, secenek);
    const tumu = durum.donem === "tumu";
    const bos: AyaSatiri | null = tumu && (Object.keys(r.tarihsiz.tahsilat).length > 0 || r.tarihsiz.masraf !== 0) ? { ay: "", tahsilat: r.tarihsiz.tahsilat, masraf: r.tarihsiz.masraf, onceki: { tahsilat: {}, masraf: 0 } } : null;
    const hepsi = bos ? [...r.aylar, bos] : r.aylar;
    const toplam: AyaSatiri = hepsi.reduce((t, x) => ({ ay: "", tahsilat: paraBirlestir(t.tahsilat, x.tahsilat), masraf: t.masraf + x.masraf, onceki: { tahsilat: paraBirlestir(t.onceki.tahsilat, x.onceki.tahsilat), masraf: t.onceki.masraf + x.onceki.masraf } }), { ay: "", tahsilat: {}, masraf: 0, onceki: { tahsilat: {}, masraf: 0 } });
    const hucre = (baslik: string, hedef: Secim["hedef"], p: (x: AyaSatiri) => Para | number): Kolon<AyaSatiri>["hucre"] => (x, ozel) => {
      const v = p(x);
      if (ozel === "toplam" || (typeof v === "number" ? v === 0 : Object.keys(v).length === 0)) return <Tutar p={v} />;
      const secim: Secim = ozel === "bos" ? { hedef: "tarihsiz" } : { hedef, ay: x.ay };
      return <button type="button" className="btn link" onClick={ac(`${baslik} · ${ozel === "bos" ? "Tarihi okunamayan" : ayAdi(x.ay)}`, secim)}><Tutar p={v} /></button>;
    };
    const kolonlar: Kolon<AyaSatiri>[] = [
      { id: "ay", ad: "Ay", deger: (x) => x.ay || "9999", hucre: (x, ozel) => (ozel === "toplam" ? <strong>Toplam</strong> : <span>{x.ay ? ayAdi(x.ay) : "Tarihi okunamayan"}</span>), csv: (x) => (x.ay ? ayAdi(x.ay) : "Tarihi okunamayan") },
      { id: "tahsilat", ad: "Tahsilat", sag: true, deger: (x) => lira(x.tahsilat), hucre: hucre("Tahsilat", "tahsilat", (x) => x.tahsilat), csv: (x) => paraMetni(x.tahsilat) },
      { id: "masraf", ad: "Masraf", sag: true, deger: (x) => x.masraf, hucre: hucre("Masraf", "gider", (x) => x.masraf), csv: (x) => kurusMetni(x.masraf) },
      { id: "onceki", ad: "Bir yıl önce tahsilat", sag: true, deger: (x) => lira(x.onceki.tahsilat), hucre: (x) => <Tutar p={x.onceki.tahsilat} />, csv: (x) => paraMetni(x.onceki.tahsilat) },
      { id: "oncekiMasraf", ad: "Bir yıl önce masraf", sag: true, deger: (x) => x.onceki.masraf, hucre: (x) => <Tutar p={x.onceki.masraf} />, csv: (x) => kurusMetni(x.onceki.masraf) },
      { id: "fark", ad: "Tahsilat farkı", sag: true, deger: (x) => lira(x.tahsilat) - lira(x.onceki.tahsilat), hucre: (x) => <Tutar p={lira(x.tahsilat) - lira(x.onceki.tahsilat)} />, csv: (x) => kurusMetni(lira(x.tahsilat) - lira(x.onceki.tahsilat)) },
    ];
    const kart = (x: AyaSatiri, ozel: Ozel): KartSatiri => ({
      baslik: ozel === "toplam" ? "Toplam" : x.ay ? ayAdi(x.ay) : "Tarihi okunamayan",
      alt: [`Masraf ${kurusMetni(x.masraf)}`, `Bir yıl önce ${paraMetni(x.onceki.tahsilat)}`].filter((m) => !m.endsWith("—")).join(" · "),
      sag: paraMetni(x.tahsilat),
      ton: "deniz",
    });
    return { kolonlar, kart, satirlar: r.aylar, bos, toplam, anahtar: (x) => x.ay || "tarihsiz", ad: (x) => (x.ay ? `${ayAdi(x.ay)} ${x.ay}` : "tarihi okunamayan"), bosAdi: "Tarihi okunamayan" };
  };

  const gorunum = useMemo(() => (g === "ay" ? ayGorunumu() : grupGorunumu(g)), [g, girdi, secenek, durum.donem]);
  return <Govde gorunum={gorunum as Gorunum<unknown>} durum={durum} guncelle={guncelle} girdi={girdi} secenek={secenek} bugun={bugun} acik={acik} kapat={() => setAcik(null)} />;
}

function Govde({ gorunum, durum, guncelle, girdi, secenek, bugun, acik, kapat }: { gorunum: Gorunum<unknown>; durum: MaliDurum; guncelle: (k: Partial<MaliDurum>) => void; girdi: MaliGirdi; secenek: MaliSecenek; bugun: string; acik: Acik | null; kapat: () => void }) {
  const g = durum.gorunum;
  const dar = useDar();
  const { kolonlar } = gorunum;
  const kolon = kolonlar.find((k) => k.id === durum.sira) ?? kolonlar[1] ?? kolonlar[0];
  const bir = `${Number(bugun.slice(0, 4)) - 1}${bugun.slice(4)}`;
  const gorunenler = useMemo(() => {
    const q = durum.ara.trim().toLocaleLowerCase("tr");
    let l = gorunum.satirlar;
    if (q) l = l.filter((r) => gorunum.ad(r).toLocaleLowerCase("tr").includes(q));
    if (g !== "ay") {
      const x = l as unknown as GrupSatiri[];
      if (durum.chip === "borclu") l = x.filter((r) => r.bakiye < 0) as unknown as typeof l;
      else if (durum.chip === "alacakli") l = x.filter((r) => r.bakiye > 0) as unknown as typeof l;
      else if (durum.chip === "hareketsiz") l = x.filter((r) => r.sonIslem === "" || r.sonIslem.slice(0, 7) < bir.slice(0, 7) || (r.sonIslem.length === 10 && r.sonIslem < bir)) as unknown as typeof l;
    }
    if (!kolon) return l;
    const yon = durum.azalan ? -1 : 1;
    return [...l].sort((a, b) => {
      const x = kolon.deger(a);
      const y = kolon.deger(b);
      const c = typeof x === "number" && typeof y === "number" ? x - y : trKarsilastir(String(x), String(y));
      return c * yon || trKarsilastir(gorunum.ad(a), gorunum.ad(b));
    });
  }, [gorunum, durum.ara, durum.chip, durum.azalan, g, kolon, bir]);

  const daraldi = gorunenler.length !== gorunum.satirlar.length;
  const gruplar = filtreGruplari(girdi, durum);
  const sirala = (id: string) => guncelle(durum.sira === id ? { azalan: !durum.azalan } : { sira: id, azalan: id !== "ad" && id !== "ay" });
  const csv = () => {
    const satir = (r: unknown, ozel?: Ozel) => kolonlar.map((k, i) => (i === 0 && ozel === "toplam" ? "Toplam" : k.csv(r)));
    const hepsi = [...gorunenler.map((r) => satir(r)), ...(gorunum.bos ? [satir(gorunum.bos)] : []), satir(gorunum.toplam, "toplam")];
    csvIndir(`mali-${g}.csv`, csvMetni(kolonlar.map((k) => k.ad), hepsi));
  };
  const satirHucreleri = (r: unknown, ozel: Ozel) => kolonlar.map((k, i) => <td key={k.id} className={`${k.sag ? "r " : ""}${i === 0 ? "mali-ilk" : ""}`}>{k.hucre(r, ozel)}</td>);

  return (
    <div className="mali-tabloyer">
      <ListeCubugu
        yerTutucu="Ara"
        aramaAdi="Tabloda ara"
        sorgu={durum.ara}
        onSorgu={(ara) => guncelle({ ara })}
        filtre={(ek) => <MaliFiltre girdi={girdi} durum={durum} guncelle={guncelle} ek={ek} />}
        sira={{ deger: kolon?.id ?? "", secenekler: kolonlar.map((k) => ({ id: k.id, ad: `Sırala: ${k.ad}` })), onDegis: (id) => guncelle({ sira: id, azalan: id !== "ad" && id !== "ay" }) }}
        yaninda={<div className="mali-ekstra"><DonemSecici durum={durum} guncelle={guncelle} /><MaliKilit /></div>}
        ekstra={
          <div className="mali-ekstra">
            <select className="select sm" aria-label="Görünüm" value={g} onChange={(e) => { const y = e.target.value as GorunumId; guncelle({ gorunum: y, sira: y === "ay" ? "ay" : "tahsilat", azalan: y !== "ay", chip: "hepsi" }); }}>
              {(Object.keys(SIRA_ADI) as GorunumId[]).map((k) => <option key={k} value={k}>{SIRA_ADI[k]}</option>)}
            </select>
            <button type="button" className="btn" aria-label={durum.azalan ? "Azalan sıra" : "Artan sıra"} onClick={() => guncelle({ azalan: !durum.azalan })}>{durum.azalan ? "↓" : "↑"}</button>
            <button type="button" className="btn mali-csv" onClick={csv}>CSV indir</button>
          </div>
        }
        say={`${gorunenler.length.toLocaleString("tr-TR")} ${SAYIM_ADI[g]}`}
        gorunumler={g === "ay" ? [] : CHIPLER}
        gorunum={durum.chip}
        onGorunum={(id) => guncelle({ chip: id as ChipId })}
      />
      <FiltreCipleri gruplar={gruplar} onDegis={(id, secili) => guncelle(id === "buro" ? { buro: secili } : { sorumlu: secili })} onTemizle={() => guncelle({ buro: [], sorumlu: [] })} />
      {etkinFiltreler(gruplar).length > 0 && gorunum.bos && g === "muvekkil" ? <p className="small muted">Büro süzgeci açıkken müvekkile bağlı olmayan tahsilatlar listelenmez.</p> : null}
      {gorunum.satirlar.length === 0 && !gorunum.bos ? (
        <div className="empty kartta"><h3>Bu dönemde kayıt yok</h3><p>Dönemi ya da Filtreleri değiştirin.</p></div>
      ) : dar ? (
        <ListeKarti etiket={SIRA_ADI[g]}>
          {[...gorunenler.map((r) => ({ r, ozel: undefined as Ozel, k: gorunum.anahtar(r) })), ...(gorunum.bos ? [{ r: gorunum.bos, ozel: "bos" as Ozel, k: "bos" }] : []), { r: gorunum.toplam, ozel: "toplam" as Ozel, k: "toplam" }].map(({ r, ozel, k }) => {
            const s = gorunum.kart(r, ozel);
            return <ListeSatiri key={k} ton={ozel === "toplam" ? "accent" : s.ton} baslik={s.baslik} alt={s.alt} sag={s.sag === "—" ? undefined : <Kapsul ton={ozel === "toplam" ? "accent" : s.ton}>{s.sag}</Kapsul>} {...(s.href ? { href: s.href } : {})} />;
          })}
        </ListeKarti>
      ) : (
        <div className="grid-box mali-tablo mali-uzun">
          <table className="grid" aria-label={SIRA_ADI[g]}>
            <thead>
              <tr>
                {kolonlar.map((k, i) => (
                  <th key={k.id} className={`${k.sag ? "r " : ""}${i === 0 ? "mali-ilk" : ""}`} aria-sort={kolon?.id === k.id ? (durum.azalan ? "descending" : "ascending") : undefined}>
                    <button type="button" className="th" onClick={() => sirala(k.id)}>{k.ad}{kolon?.id === k.id ? <span aria-hidden="true">{durum.azalan ? " ↓" : " ↑"}</span> : null}</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {gorunenler.map((r) => (
                <tr key={gorunum.anahtar(r)} className={g === "muvekkil" ? "acilir" : ""} onClick={g === "muvekkil" ? () => { location.hash = muvAdresi((r as GrupSatiri).muvekkilNo || (r as GrupSatiri).anahtar); } : undefined}>{satirHucreleri(r, undefined)}</tr>
              ))}
              {gorunum.bos ? <tr key="bos" className="mali-es-satir">{satirHucreleri(gorunum.bos, "bos")}</tr> : null}
            </tbody>
            <tfoot><tr className="mali-toplam">{satirHucreleri(gorunum.toplam, "toplam")}</tr></tfoot>
          </table>
        </div>
      )}
      {daraldi ? <p className="small muted">{gorunenler.length} {SAYIM_ADI[g]} gösteriliyor; Toplam dönemin tümünü sayar.</p> : null}
      {acik ? <SatirlarPenceresi baslik={acik.baslik} secim={acik.secim} girdi={girdi} secenek={secenek} onKapat={kapat} /> : null}
    </div>
  );
}
