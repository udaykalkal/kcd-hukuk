import { useMemo, useState } from "react";
import { liraMetni } from "../../../cekirdek/para";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import { maliGorunumu } from "../../../oturum/maliVeri";
import { useKomut, useOturum } from "../../kancalar";
import { Ikon } from "../../app/Ikon";
import { Sekmeler } from "../../ds";
import { NedenFormu } from "../dosya/NedenFormu";
import { AcilirMenu } from "../ortak/AcilirMenu";
import { EslesmemisDugmesi } from "../ortak/EslesmemisDugmesi";
import { MaliOzet } from "./MaliOzet";
import { GelirPanosu, MasrafPanosu } from "./MaliPanolar";
import { MaliTablo } from "./MaliTablo";
import { DonemSecici, MaliFiltre, useMaliDurum, useMaliVeri } from "./MaliOrtak";
import { SEKMELER } from "./maliDurum";
import { AnlasmaFormu, MasrafFormu, TahsilatFormu, type TahsilatOn } from "./MaliFormlari";

type Acik = { tur: "tahsilat"; on?: TahsilatOn } | { tur: "anlasma" } | { tur: "masraf" } | { tur: "tahsilatSil"; no: string } | { tur: "masrafSil"; no: string } | null;

const trGun = (iso: string): string => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");
/** The ⋯ of a ledger row: the one place a row can be removed (docs/PLAN.md U26); the answer carries "Geri al". */
function SatirMenusu({ ad, onSil }: { ad: string; onSil: () => void }) {
  return (
    <AcilirMenu etiket="⋯" ad={`${ad} işlemleri`} sinif="btn ghost sm">
      {(kapat) => <button type="button" role="menuitem" className="mi danger" onClick={() => { kapat(); onSil(); }}>Sil…</button>}
    </AcilirMenu>
  );
}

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
  const [ara, setAra] = useState("");
  const [masrafGorunum, setMasrafGorunum] = useState<"defter" | "bakiye">("defter");
  const esAra = durum.es ?? "";
  const [otoIlk, setOtoIlk] = useState(false);
  const esAc = (p: boolean, otomatik = false) => {
    setOtoIlk(p && otomatik);
    guncelle({ p });
  };
  const bugun = bugunIso(simdi);
  const m = o.magaza;
  const bagli = m !== null && o.profil !== null;
  const g = useMemo(() => (m ? maliGorunumu(m, { bugun, ara }) : null), [m, bugun, ara]);
  const veri = useMaliVeri(simdi, durum);
  const panoSekmesi = sekme === "Özet" || sekme === "Müvekkile göre";
  const muvekkiller = g?.muvekkiller ?? [];
  const kapat = () => setAcik(null);

  const defter = g?.defter ?? null;
  const ozet = g?.ozet ?? null;
  const anlasmalar = g?.anlasmalar ?? [];
  const masraf = g?.masrafVar ? g : null;
  const masrafListe = g?.masrafListe ?? null;
  const bakiye = g?.bakiye ?? null;
  // "Geçerli" on every row says nothing: the column appears only when a row is not valid
  const durumKolonu = !!defter && defter.satirlar.some((r) => r.silindi || (r.durum !== "" && r.durum !== "Geçerli"));

  const dugme = sekme === "Masraf" ? "Masraf ekle" : sekme === "Anlaşmalar" ? "Anlaşma ekle" : "Tahsilat ekle";
  const ac = () => setAcik(sekme === "Masraf" ? { tur: "masraf" } : sekme === "Anlaşmalar" ? { tur: "anlasma" } : { tur: "tahsilat" });
  const bosPano = veri.girdi !== null && veri.girdi.tahsilatlar.length + veri.girdi.masraflar.length === 0;

  return (
    <div className="page mali">
      <div className="tabs-row">
        <Sekmeler etiket="Mali sekmeleri" sekmeler={SEKMELER.map((x) => ({ id: x.id, ad: x.ad }))} secili={durum.sekme} onSec={(id) => guncelle({ sekme: id as typeof durum.sekme, p: false, es: null })} />
      </div>
      <div className="toolbar">
        {panoSekmesi ? null : <input className="input" aria-label="Ara" placeholder="Ara" value={ara} onChange={(e) => setAra(e.target.value)} disabled={sekme === "Anlaşmalar"} />}
        {sekme === "Özet" || sekme === "Gelir" || sekme === "Masraf" ? <><MaliFiltre girdi={veri.girdi} durum={durum} guncelle={guncelle} /><DonemSecici durum={durum} guncelle={guncelle} /></> : null}
        {sekme === "Masraf" ? (
          <button type="button" className="btn ghost" onClick={() => setMasrafGorunum(masrafGorunum === "defter" ? "bakiye" : "defter")}>{masrafGorunum === "defter" ? "Bakiyeler" : "Defter"}</button>
        ) : null}
        <span className="mali-kilit" role="img" title="Tutarlar bu ekranda kalır, modele gitmez." aria-label="Tutarlar bu ekranda kalır, modele gitmez."><Ikon ad="lock" sm /></span>
        <span className="grow" />
        {bagli && (sekme === "Gelir" || sekme === "Masraf") ? <EslesmemisDugmesi tur={sekme === "Gelir" ? "tahsilat" : "masraf"} acik={durum.p} onAcik={esAc} ara={esAra} otomatik={otoIlk} /> : null}
        <button type="button" className="btn primary" disabled={!bagli} title={bagli ? "" : "Önce tablolara bağlanın"} onClick={ac}><Ikon ad="plus" />{dugme}</button>
      </div>

      {!bagli ? (
        <div className="empty"><div className="art neutral"><Ikon ad="coins" /></div><h3>{sekme} okunmadı</h3><p>Önce tablolara bağlanın.</p></div>
      ) : panoSekmesi && !veri.okundu ? (
        <div className="empty"><div className="art neutral"><Ikon ad="coins" /></div><h3>Gelir tabloları okunamadı</h3><p>Bu tablolar size açık değil ya da okunamadı; tutarlar gösterilmez. Masraf sekmesi ayrıca okunur.</p></div>
      ) : sekme === "Özet" && veri.girdi ? (
        <MaliOzet girdi={veri.girdi} secenek={veri.secenek} bos={bosPano} durum={durum} />
      ) : sekme === "Müvekkile göre" && veri.girdi ? (
        <MaliTablo girdi={veri.girdi} secenek={veri.secenek} durum={durum} guncelle={guncelle} bugun={veri.bugun} />
      ) : sekme === "Gelir" ? (
        <>
          {veri.girdi && veri.okundu ? <GelirPanosu girdi={veri.girdi} secenek={veri.secenek} esAc={(oto) => esAc(true, oto === true)} /> : null}
          {ozet && (ozet.toplam > 0 || !defter || defter.sayi === 0) ? <p className="small" aria-label="Son 12 ay">Son 12 ay: {para(ozet.toplam)} · aylık ortalama {para(ozet.aylikOrtalama)}</p> : null}
          <div className="grid-box">
            <table className="grid">
              <thead><tr>{["Tarih", "Müvekkil", "Açıklama", "Net", ...(durumKolonu ? ["Durum"] : []), ""].map((b, i) => <th key={i} className={b === "Net" ? "r" : ""}><div className="th">{b}</div></th>)}</tr></thead>
              <tbody>
                {defter && defter.satirlar.length > 0 ? defter.satirlar.map((s) => (
                  <tr key={s.kayitNo} style={s.silindi ? { textDecoration: "line-through" } : undefined}>
                    <td className="num">{trGun(s.tarih) || s.ay || "Tarih yok"}</td>
                    <td>{s.muvekkil}</td>
                    <td>{s.aciklama}</td>
                    <td className="num r">{para(s.net)}</td>
                    {durumKolonu ? <td>{s.silindi ? "Silindi" : s.durum}</td> : null}
                    <td>{s.silindi ? null : <SatirMenusu ad={`${s.muvekkil || s.kayitNo} tahsilatı`} onSil={() => setAcik({ tur: "tahsilatSil", no: s.kayitNo })} />}</td>
                  </tr>
                )) : <tr><td colSpan={durumKolonu ? 6 : 5}><div className="empty"><h3>Defterde tahsilat yok</h3></div></td></tr>}
              </tbody>
            </table>
          </div>
        </>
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
        <div className="empty"><div className="art neutral"><Ikon ad="coins" /></div><h3>Masraf defteri bu okumada yok</h3><p>Kaydedilmedi. Deftere yazılmadı.</p></div>
      ) : (
        <>
        {veri.girdi ? <MasrafPanosu girdi={veri.girdi} secenek={veri.secenek} esAc={(oto) => esAc(true, oto === true)} durum={durum} /> : null}
        {masrafGorunum === "bakiye" && bakiye ? (
        <div className="grid-box">
          <table className="grid">
            <thead><tr>{["Müvekkil", "Avans", "Masraf", "Bakiye", "Satır"].map((b) => <th key={b}><div className="th">{b}</div></th>)}</tr></thead>
            <tbody>
              {bakiye.satirlar.map((s) => <tr key={s.muvekkil}><td>{s.ad || s.muvekkil}</td><td className="num">{para(s.avans)}</td><td className="num">{para(s.gider)}</td><td className="num">{para(s.bakiye)}</td><td className="num">{s.satir}</td></tr>)}
              {bakiye.numarasiz.satir > 0 ? <tr><td>Eşleşmemiş satırlar</td><td className="num">{para(bakiye.numarasiz.avans)}</td><td className="num">{para(bakiye.numarasiz.gider)}</td><td /><td className="num">{bakiye.numarasiz.satir}</td></tr> : null}
              <tr><td><strong>Toplam</strong></td><td className="num">{para(bakiye.toplam.avans)}</td><td className="num">{para(bakiye.toplam.gider)}</td><td className="num">{para(bakiye.toplam.bakiye)}</td><td /></tr>
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid-box">
          <table className="grid">
            <thead><tr>{["Tarih", "Müvekkil", "Nevi", "Açıklama", "Gelir", "Gider", ""].map((b, i) => <th key={i} className={b === "Gelir" || b === "Gider" ? "r" : ""}><div className="th">{b}</div></th>)}</tr></thead>
            <tbody>
              {masrafListe && masrafListe.satirlar.length > 0 ? masrafListe.satirlar.map((s) => (
                <tr key={s.kayitNo} style={s.silindi ? { textDecoration: "line-through" } : undefined}>
                  <td className="num">{trGun(s.tarih)}</td>
                  <td>{s.muvekkil}</td>
                  <td>{s.nevi}</td>
                  <td>{s.aciklama}</td>
                  <td className="num r">{para(s.gelir)}</td>
                  <td className="num r">{para(s.gider)}</td>
                  <td>{s.silindi ? null : <SatirMenusu ad={`${s.muvekkil || s.nevi || "Masraf"} satırı`} onSil={() => setAcik({ tur: "masrafSil", no: s.kayitNo })} />}</td>
                </tr>
              )) : <tr><td colSpan={7}><div className="empty"><h3>Defterde satır yok</h3></div></td></tr>}
            </tbody>
          </table>
        </div>
      )}
        </>
      )}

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
