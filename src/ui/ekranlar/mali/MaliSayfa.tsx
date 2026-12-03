import { useMemo, useState } from "react";
import { defteriSuz } from "../../../alan/mali/sorguDefter";
import { liraMetni } from "../../../cekirdek/para";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { maliGorunumu } from "../../../oturum/maliVeri";
import { useKomut, useOturum } from "../../kancalar";
import { Ikon } from "../../app/Ikon";
import { Dugme, SayfaBasligi, Sekmeler } from "../../ds";
import { NedenFormu } from "../dosya/NedenFormu";
import { EslesmemisDugmesi } from "../ortak/EslesmemisDugmesi";
import { MaliOzet, SorumluyaGoreKarti, TaksitKartlari } from "./MaliOzet";
import { GelirPanosu } from "./GelirPanosu";
import { MasrafPanosu } from "./MasrafPanosu";
import { MaliTablo } from "./MaliTablo";
import { DonemSecici, MaliFiltre, useMaliDurum, useMaliVeri } from "./MaliOrtak";
import { donemAdi } from "./maliMetin";
import { SEKMELER } from "./maliDurum";
import { ANLASMA_SUZGECLERI, anlasmaSuz, anlasmaToplami, type AnlasmaSuzgeci } from "./anlasmaSuzgeci";
import { AnlasmaFormu, MasrafFormu, TahsilatFormu, type TahsilatOn } from "./MaliFormlari";
import { alindi } from "../../../oturum/kayitSonucu";
import { MaliDuzenle } from "./MaliDuzenle";
import { OdendiPenceresi } from "./OdendiPenceresi";

type Acik = { tur: "odendi"; no: string } | { tur: "tahsilat"; on?: TahsilatOn } | { tur: "anlasma" } | { tur: "masraf" } | { tur: "tahsilatSil"; no: string } | { tur: "masrafSil"; no: string } | { tur: "duzenle"; ne: "tahsilat" | "masraf"; no: string } | null;

const trGun = (iso: string): string => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");
const ustAdi = (d: string, simdi: Date): string => {
  const y = simdi.getFullYear();
  return d === "buYil" ? String(y) : d === "gecenYil" ? String(y - 1) : d === "buAy" ? `${["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"][simdi.getMonth()]} ${y}` : d === "tumu" ? "Tüm yıllar" : "Seçilen aralık";
};
const para = (k: number | null): string => (k === null ? "" : `${liraMetni(k as never)} TL`);

/**
 * Mali: the gelir ledger, the agreements with their instalments, and the masraf ledger with the client balances. It
 * reads what the session holds and writes only through the commands of the gelir and masraf slices; every amount stays
 * on this screen (the model never sees it).
 */
export function MaliSayfa({ simdi }: { simdi: Date }) {
  const o = useOturum();
  const komut = useKomut();
  const [durum, guncelle] = useMaliDurum();
  const sekme = SEKMELER.find((x) => x.id === durum.sekme)?.ad ?? "Özet";
  const [acik, setAcik] = useState<Acik>(null);
  const esAra = durum.es ?? "";
  const [otoIlk, setOtoIlk] = useState(false);
  const esAc = (p: boolean, otomatik = false) => {
    setOtoIlk(p && otomatik);
    guncelle({ p });
  };
  const bugun = bugunIso(simdi);
  const m = o.magaza;
  const bagli = m !== null && o.profil !== null;
  const g = useMemo(() => (m ? maliGorunumu(m, { bugun }) : null), [m, bugun]);
  const veri = useMaliVeri(simdi, durum);
  const panoSekmesi = sekme === "Özet" || sekme === "Müvekkile göre" || sekme === "Gelir";
  const muvekkiller = g?.muvekkiller ?? [];
  const kapat = () => setAcik(null);

  const anlasmalar = g?.anlasmalar ?? [];
  // the Anlaşmalar tab: a search, four views and the totals of what is shown (2.16)
  const [anlasmaAra, setAnlasmaAra] = useState("");
  const [anlasmaSuzgec, setAnlasmaSuzgec] = useState<AnlasmaSuzgeci>("tumu");
  const gorunenAnlasma = anlasmaSuz(anlasmalar, anlasmaAra, anlasmaSuzgec);
  const anlasmaAdet = (s: AnlasmaSuzgeci): number => anlasmaSuz(anlasmalar, anlasmaAra, s).length;
  const anlasmaTop = anlasmaToplami(gorunenAnlasma);
  const masraf = g?.masrafVar ? g : null;
  const masrafListe = g?.masrafListe ?? null;
  // the button counts this kind's unmatched rows of the period (the pop-up lists them all)
  const esDonem = { ad: donemAdi(durum.donem), ...(veri.secenek.bas ? { bas: veri.secenek.bas } : {}), ...(veri.secenek.bit ? { bit: veri.secenek.bit } : {}) };

  const bosPano = veri.girdi !== null && veri.girdi.tahsilatlar.length + veri.girdi.masraflar.length === 0;

  return (
    <div className="page mali">
      <SayfaBasligi
        ustSatir={`${ustAdi(durum.donem, simdi)} · KCD Hukuk`}
        baslik="Mali"
        eylemler={
          <>
            {sekme === "Özet" || sekme === "Gelir" || sekme === "Masraf" ? <><MaliFiltre girdi={veri.girdi} durum={durum} guncelle={guncelle} /><DonemSecici durum={durum} guncelle={guncelle} /></> : null}
            {bagli ? <Dugme tur="dolu" ikon="plus" onClick={() => setAcik({ tur: "tahsilat" })}>Yeni tahsilat</Dugme> : null}
          </>
        }
      />
      <Sekmeler etiket="Mali sekmeleri" sekmeler={SEKMELER.map((x) => ({ id: x.id, ad: x.ad }))} secili={durum.sekme} onSec={(id) => guncelle({ sekme: id as typeof durum.sekme, p: false, es: null })} />
      {bagli && (sekme === "Gelir" || sekme === "Masraf") ? (
        <div className="toolbar"><EslesmemisDugmesi tur={sekme === "Gelir" ? "tahsilat" : "masraf"} acik={durum.p} onAcik={esAc} ara={esAra} otomatik={otoIlk} donem={esDonem} /></div>
      ) : null}

      {!bagli ? (
        <div className="empty kartta"><div className="art neutral"><Ikon ad="coins" /></div><h3>{sekme} şu an gösterilemiyor</h3><p>Önce büro kayıtlarına bağlanın.</p></div>
      ) : panoSekmesi && !veri.okundu ? (
        <div className="empty kartta"><div className="art neutral"><Ikon ad="coins" /></div><h3>Gelir tabloları okunamadı</h3><p>Bu tablolar size açık değil ya da okunamadı; tutarlar gösterilmez. Masraf sekmesi ayrıca okunur.</p></div>
      ) : sekme === "Özet" && veri.girdi ? (
        <MaliOzet girdi={veri.girdi} secenek={veri.secenek} bos={bosPano} durum={durum} anlasmalar={anlasmalar} onBagla={(tur) => { guncelle({ sekme: tur === "masraf" ? "masraf" : "gelir", p: true, es: null }); }} />
      ) : sekme === "Müvekkile göre" && veri.girdi ? (
        <><MaliTablo girdi={veri.girdi} secenek={veri.secenek} durum={durum} guncelle={guncelle} bugun={veri.bugun} /><SorumluyaGoreKarti girdi={veri.girdi} secenek={veri.secenek} /></>
      ) : sekme === "Gelir" && veri.girdi ? (
        <GelirPanosu girdi={veri.girdi} secenek={veri.secenek} donem={durum.donem} esAc={(oto) => esAc(true, oto === true)} onDuzenle={(no) => setAcik({ tur: "duzenle", ne: "tahsilat", no })} onSil={(no) => setAcik({ tur: "tahsilatSil", no })} />
      ) : sekme === "Anlaşmalar" && anlasmalar.length === 0 ? (
        <div className="empty kartta"><div className="art neutral"><Ikon ad="coins" /></div><h3>Anlaşma yok</h3><p>Taksitli ya da sabit ücretli bir anlaşma eklediğinizde burada görünür.</p></div>
      ) : sekme === "Anlaşmalar" ? (
        <>
        {veri.girdi ? <TaksitKartlari girdi={veri.girdi} secenek={veri.secenek} /> : null}
        <div className="lc anlasma-bar">
          <div className="input-icon lc-q">
            <Ikon ad="search" />
            <input className="input" type="search" placeholder="Anlaşma, müvekkil ya da tür ara" aria-label="Anlaşmalarda ara" value={anlasmaAra} onChange={(e) => setAnlasmaAra(e.target.value)} />
          </div>
          <div className="seg" role="group" aria-label="Anlaşma görünümü">
            {ANLASMA_SUZGECLERI.map((x) => (
              <button key={x.id} type="button" aria-pressed={anlasmaSuzgec === x.id} onClick={() => setAnlasmaSuzgec(x.id)}>{x.ad} {anlasmaAdet(x.id)}</button>
            ))}
          </div>
        </div>
        <p className="small muted anlasma-toplam" role="status">{anlasmaTop.adet} anlaşma · Anlaşılan {para(anlasmaTop.tutar)} · Ödenen {para(anlasmaTop.odenen)} · Kalan {para(anlasmaTop.kalan)}</p>
        {gorunenAnlasma.length === 0 ? <p className="small muted" role="status">Bu aramayla ve görünümle anlaşma yok.</p> : null}
        <div className="grid-box">
          <table className="grid">
            <thead><tr>{["Anlaşma", "Müvekkil", "Tür", "Tutar", "Ödenen", ""].map((b, i) => <th key={i}><div className="th">{b}</div></th>)}</tr></thead>
            <tbody>
              {gorunenAnlasma.flatMap((a) => {
                return [
                  <tr key={a.kayitNo}>
                    <td className="num">{a.kayitNo}</td>
                    <td>{gorunenTaraf(a.muvekkil)}</td>
                    <td>{a.tur}</td>
                    <td className="num">{para(a.tutar)}</td>
                    <td className="num">%{a.odenenOran}</td>
                    <td />
                  </tr>,
                  ...a.taksitler.map((t) => (
                    <tr key={`${a.kayitNo}/${t.no}`}>
                      <td className="num small muted">Taksit {t.no}</td>
                      <td className="small muted">{trGun(t.vade)}</td>
                      <td className="small muted">{t.durum}</td>
                      <td className="num small">{para(t.tutar)}</td>
                      <td />
                      <td>{t.durum !== "Ödendi" ? <button type="button" className="btn ghost" onClick={() => setAcik({ tur: "tahsilat", on: { muvekkil: a.muvekkilNo, anlasma: a.kayitNo, taksit: t.no, tutar: liraMetni(t.tutar), ...(a.dosya ? { dosya: a.dosya } : {}) } })}>Ödendi</button> : null}</td>
                    </tr>
                  )),
                ];
              })}
            </tbody>
          </table>
        </div>
        </>
      ) : masraf === null ? (
        <div className="empty kartta"><div className="art neutral"><Ikon ad="coins" /></div><h3>Masraf defteri şu an gösterilemiyor</h3><p>Sayfayı yenileyip yeniden deneyin.</p></div>
      ) : veri.girdi ? (
        <MasrafPanosu girdi={veri.girdi} secenek={veri.secenek} donem={durum.donem} defter={defteriSuz(masrafListe?.satirlar ?? [], veri.girdi, veri.secenek)} onOdendi={(no) => void komut.calistir("avukataOdendi", { kayitNo: no, tarih: bugun })} onOdendiTarih={(no) => setAcik({ tur: "odendi", no })} onIncelendi={(no) => void komut.calistir("masrafIncelendi", { kayitNo: no })} onGeriGetir={(no) => void komut.calistir("masrafSilmeyiKaldir", { kayitNo: no })} onDuzenle={(no) => setAcik({ tur: "duzenle", ne: "masraf", no })} onSil={(no) => setAcik({ tur: "masrafSil", no })} />
      ) : null}

      {acik?.tur === "tahsilat" ? <TahsilatFormu muvekkiller={muvekkiller} bugun={bugun} {...(acik.on ? { on: acik.on } : {})} onKapat={kapat} /> : null}
      {acik?.tur === "anlasma" ? <AnlasmaFormu muvekkiller={muvekkiller} bugun={bugun} onKapat={kapat} /> : null}
      {acik?.tur === "odendi" ? <OdendiPenceresi no={acik.no} bugun={bugun} onKapat={kapat} /> : null}
      {acik?.tur === "masraf" ? <MasrafFormu muvekkiller={muvekkiller} bugun={bugun} onKapat={kapat} /> : null}
      {acik?.tur === "duzenle" && veri.girdi ? <MaliDuzenle tur={acik.ne} kayitNo={acik.no} girdi={veri.girdi} onKapat={kapat} /> : null}
      {acik?.tur === "tahsilatSil" ? (
        <NedenFormu baslik="Tahsilatı sil" dugme="Tahsilatı sil" tehlike konu={{ ikon: "coins", ton: "red", ad: `Tahsilat ${acik.no}` }} kapanirKalir={{ baslik: "Kalkar", kapanir: "Tahsilat kaydı listelerden ve toplamlardan kalkar.", kalir: "Müvekkil, dosya ve diğer kayıtlar etkilenmez." }} mesgul={komut.calisiyor} onKapat={kapat} onGonder={async (neden) => {
          const y = await komut.calistir("tahsilatSil", { kayitNo: acik.no, neden });
          return alindi(y);
        }} />
      ) : null}
      {acik?.tur === "masrafSil" ? (
        <NedenFormu baslik="Masrafı sil" dugme="Masrafı sil" tehlike konu={{ ikon: "masraf", ton: "red", ad: `Masraf ${acik.no}` }} kapanirKalir={{ baslik: "Kalkar", kapanir: "Masraf kaydı listelerden ve toplamlardan kalkar.", kalir: "Müvekkil, dosya ve diğer kayıtlar etkilenmez." }} mesgul={komut.calisiyor} onKapat={kapat} onGonder={async (neden) => {
          const y = await komut.calistir("masrafSil", { kayitNo: acik.no, ...(neden.trim() ? { neden: neden.trim() } : {}) });
          return alindi(y);
        }} />
      ) : null}
    </div>
  );
}
