import { useMemo, useState } from "react";
import { liraMetni } from "../../../cekirdek/para";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import { maliOzet } from "../../../alan/mali/sorgular";
import { maliGorunumu } from "../../../oturum/maliVeri";
import { useKomut, useOturum } from "../../kancalar";
import { Ikon } from "../../app/Ikon";
import { Sekmeler } from "../../ds";
import { NedenFormu } from "../dosya/NedenFormu";
import { EslesmemisDugmesi } from "../ortak/EslesmemisDugmesi";
import { MaliOzet } from "./MaliOzet";
import { GelirPanosu } from "./GelirPanosu";
import { MasrafPanosu } from "./MasrafPanosu";
import { MaliTablo } from "./MaliTablo";
import { DonemSecici, MaliFiltre, useMaliDurum, useMaliVeri } from "./MaliOrtak";
import { donemAdi } from "./maliMetin";
import { SEKMELER } from "./maliDurum";
import { AnlasmaFormu, MasrafFormu, TahsilatFormu, type TahsilatOn } from "./MaliFormlari";

type Acik = { tur: "tahsilat"; on?: TahsilatOn } | { tur: "anlasma" } | { tur: "masraf" } | { tur: "tahsilatSil"; no: string } | { tur: "masrafSil"; no: string } | null;

const trGun = (iso: string): string => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");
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
  const masraf = g?.masrafVar ? g : null;
  const masrafListe = g?.masrafListe ?? null;
  // the unmatched rows of the period on the button (the pop-up lists them all)
  const donemOzeti = useMemo(() => (veri.girdi ? maliOzet(veri.girdi, veri.secenek) : null), [veri.girdi, veri.secenek]);
  const esDonem = donemOzeti ? { adet: sekme === "Masraf" ? donemOzeti.eslesmemis.masrafAdet : donemOzeti.eslesmemis.adet, ad: donemAdi(durum.donem) } : undefined;

  const dugme = sekme === "Masraf" ? "Masraf ekle" : sekme === "Anlaşmalar" ? "Anlaşma ekle" : "Tahsilat ekle";
  const ac = () => setAcik(sekme === "Masraf" ? { tur: "masraf" } : sekme === "Anlaşmalar" ? { tur: "anlasma" } : { tur: "tahsilat" });
  const bosPano = veri.girdi !== null && veri.girdi.tahsilatlar.length + veri.girdi.masraflar.length === 0;

  return (
    <div className="page mali">
      <div className="tabs-row">
        <Sekmeler etiket="Mali sekmeleri" sekmeler={SEKMELER.map((x) => ({ id: x.id, ad: x.ad }))} secili={durum.sekme} onSec={(id) => guncelle({ sekme: id as typeof durum.sekme, p: false, es: null })} />
      </div>
      <div className="toolbar">
        {sekme === "Özet" || sekme === "Gelir" || sekme === "Masraf" ? <><MaliFiltre girdi={veri.girdi} durum={durum} guncelle={guncelle} /><DonemSecici durum={durum} guncelle={guncelle} /></> : null}
        <span className="mali-kilit" role="img" title="Tutarlar bu ekranda kalır, modele gitmez." aria-label="Tutarlar bu ekranda kalır, modele gitmez."><Ikon ad="lock" sm /></span>
        <span className="grow" />
        {bagli && (sekme === "Gelir" || sekme === "Masraf") ? <EslesmemisDugmesi tur={sekme === "Gelir" ? "tahsilat" : "masraf"} acik={durum.p} onAcik={esAc} ara={esAra} otomatik={otoIlk} {...(esDonem ? { donem: esDonem } : {})} /> : null}
        <button type="button" className="btn primary" disabled={!bagli} title={bagli ? "" : "Önce tablolara bağlanın"} onClick={ac}><Ikon ad="plus" />{dugme}</button>
      </div>

      {!bagli ? (
        <div className="empty"><div className="art neutral"><Ikon ad="coins" /></div><h3>{sekme} şu an gösterilemiyor</h3><p>Önce tablolara bağlanın.</p></div>
      ) : panoSekmesi && !veri.okundu ? (
        <div className="empty"><div className="art neutral"><Ikon ad="coins" /></div><h3>Gelir tabloları okunamadı</h3><p>Bu tablolar size açık değil ya da okunamadı; tutarlar gösterilmez. Masraf sekmesi ayrıca okunur.</p></div>
      ) : sekme === "Özet" && veri.girdi ? (
        <MaliOzet girdi={veri.girdi} secenek={veri.secenek} bos={bosPano} durum={durum} />
      ) : sekme === "Müvekkile göre" && veri.girdi ? (
        <MaliTablo girdi={veri.girdi} secenek={veri.secenek} durum={durum} guncelle={guncelle} bugun={veri.bugun} />
      ) : sekme === "Gelir" && veri.girdi ? (
        <GelirPanosu girdi={veri.girdi} secenek={veri.secenek} donem={durum.donem} esAc={(oto) => esAc(true, oto === true)} onSil={(no) => setAcik({ tur: "tahsilatSil", no })} />
      ) : sekme === "Anlaşmalar" ? (
        <div className="grid-box">
          <table className="grid">
            <thead><tr>{["Anlaşma", "Müvekkil", "Tür", "Tutar", "Ödenen", ""].map((b, i) => <th key={i}><div className="th">{b}</div></th>)}</tr></thead>
            <tbody>
              {anlasmalar.length > 0 ? anlasmalar.flatMap((a) => {
                return [
                  <tr key={a.kayitNo}>
                    <td className="num">{a.kayitNo}</td>
                    <td>{a.muvekkil}</td>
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
              }) : <tr><td colSpan={6}><div className="empty"><h3>Anlaşma yok</h3></div></td></tr>}
            </tbody>
          </table>
        </div>
      ) : masraf === null ? (
        <div className="empty"><div className="art neutral"><Ikon ad="coins" /></div><h3>Masraf defteri şu an gösterilemiyor</h3><p>Sayfayı yenileyip yeniden deneyin.</p></div>
      ) : veri.girdi ? (
        <MasrafPanosu girdi={veri.girdi} secenek={veri.secenek} donem={durum.donem} defter={masrafListe?.satirlar ?? []} onSil={(no) => setAcik({ tur: "masrafSil", no })} />
      ) : null}

      {acik?.tur === "tahsilat" ? <TahsilatFormu muvekkiller={muvekkiller} bugun={bugun} {...(acik.on ? { on: acik.on } : {})} onKapat={kapat} /> : null}
      {acik?.tur === "anlasma" ? <AnlasmaFormu muvekkiller={muvekkiller} bugun={bugun} onKapat={kapat} /> : null}
      {acik?.tur === "masraf" ? <MasrafFormu muvekkiller={muvekkiller} bugun={bugun} onKapat={kapat} /> : null}
      {acik?.tur === "tahsilatSil" ? (
        <NedenFormu baslik="Tahsilatı sil" dugme="Sil" mesgul={komut.calisiyor} onKapat={kapat} onGonder={async (neden) => {
          const y = await komut.calistir("tahsilatSil", { kayitNo: acik.no, neden });
          return !!y && y.yanit.durum !== "reddedildi";
        }} />
      ) : null}
      {acik?.tur === "masrafSil" ? (
        <NedenFormu baslik="Masrafı sil" dugme="Sil" mesgul={komut.calisiyor} onKapat={kapat} onGonder={async (neden) => {
          const y = await komut.calistir("masrafSil", { kayitNo: acik.no, ...(neden.trim() ? { neden: neden.trim() } : {}) });
          return !!y && y.yanit.durum !== "reddedildi";
        }} />
      ) : null}
    </div>
  );
}
