import { useEffect, useMemo, useState } from "react";
import { liraMetni } from "../../../cekirdek/para";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import { maliGorunumu } from "../../../oturum/maliVeri";
import { useKomut, useOturum } from "../../kancalar";
import { Ikon } from "../../app/Ikon";
import { NedenFormu } from "../dosya/NedenFormu";
import { Eslesmemis, useEslesmemisSayisi } from "../ortak/Eslesmemis";
import { AnlasmaFormu, MasrafFormu, TahsilatFormu, type TahsilatOn } from "./MaliFormlari";

type Sekme = "Gelir" | "Anlaşmalar" | "Masraf" | "Eşleşmemiş";
type Acik = { tur: "tahsilat"; on?: TahsilatOn } | { tur: "anlasma" } | { tur: "masraf" } | { tur: "tahsilatSil"; no: string } | { tur: "masrafSil"; no: string } | null;

/** `#mali?e=<name>`: the Müvekkil page's link opens Eşleşmemiş with the search filled. */
const esOku = (hash: string): string | null => new URLSearchParams(hash.split("?")[1] ?? "").get("e");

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
  const [sekme, setSekme] = useState<Sekme>(() => (esOku(location.hash) !== null ? "Eşleşmemiş" : "Gelir"));
  const [acik, setAcik] = useState<Acik>(null);
  const [ara, setAra] = useState("");
  const [esAra, setEsAra] = useState(() => esOku(location.hash) ?? "");
  const [masrafGorunum, setMasrafGorunum] = useState<"defter" | "bakiye">("defter");
  const eslesmemisSayi = useEslesmemisSayisi();
  useEffect(() => {
    const dinle = () => {
      const e = esOku(location.hash);
      if (e === null) return;
      setEsAra(e);
      setSekme("Eşleşmemiş");
    };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, []);
  const bugun = bugunIso(simdi);
  const m = o.magaza;
  const bagli = m !== null && o.profil !== null;
  const g = useMemo(() => (m ? maliGorunumu(m, { bugun, ara }) : null), [m, bugun, ara]);
  const muvekkiller = g?.muvekkiller ?? [];
  const kapat = () => setAcik(null);

  const defter = g?.defter ?? null;
  const ozet = g?.ozet ?? null;
  const anlasmalar = g?.anlasmalar ?? [];
  const masraf = g?.masrafVar ? g : null;
  const masrafListe = g?.masrafListe ?? null;
  const bakiye = g?.bakiye ?? null;

  const dugme = sekme === "Gelir" ? "Tahsilat ekle" : sekme === "Masraf" ? "Masraf ekle" : "Anlaşma ekle";
  const ac = () => setAcik(sekme === "Gelir" ? { tur: "tahsilat" } : sekme === "Masraf" ? { tur: "masraf" } : { tur: "anlasma" });

  return (
    <div className="page mali">
      <div className="tabs-row">
        <div className="tabs" role="tablist">
          {((["Gelir", "Anlaşmalar", "Masraf", "Eşleşmemiş"]) as const).map((ad) => (
            <button key={ad} type="button" className="tab" role="tab" aria-selected={sekme === ad} onClick={() => setSekme(ad)}>{ad}{ad === "Eşleşmemiş" && eslesmemisSayi > 0 ? <span className="badge"> {eslesmemisSayi}</span> : null}</button>
          ))}
        </div>
      </div>
      <div className="toolbar">
        {sekme === "Eşleşmemiş" ? null : <input className="input" aria-label="Ara" placeholder="Ara" value={ara} onChange={(e) => setAra(e.target.value)} disabled={sekme === "Anlaşmalar"} />}
        {sekme === "Masraf" ? (
          <button type="button" className="btn ghost" onClick={() => setMasrafGorunum(masrafGorunum === "defter" ? "bakiye" : "defter")}>{masrafGorunum === "defter" ? "Bakiyeler" : "Defter"}</button>
        ) : null}
        {sekme === "Eşleşmemiş" ? null : <span className="small muted">Tutarlar bu ekranda kalır, modele gitmez.</span>}
        <span className="grow" />
        {sekme === "Eşleşmemiş" ? null : <button type="button" className="btn primary" disabled={!bagli} title={bagli ? "" : "Önce tablolara bağlanın"} onClick={ac}><Ikon ad="plus" />{dugme}</button>}
      </div>

      {!bagli ? (
        <div className="empty"><div className="art neutral"><Ikon ad="coins" /></div><h3>{sekme} okunmadı</h3><p>Önce tablolara bağlanın.</p></div>
      ) : sekme === "Eşleşmemiş" ? (
        <Eslesmemis key={esAra} yazabilir={o.profil !== null} ara={esAra} />
      ) : sekme === "Gelir" ? (
        <>
          {ozet ? <p className="small" aria-label="Son 12 ay">Son 12 ay: {para(ozet.toplam)} · aylık ortalama {para(ozet.aylikOrtalama)}</p> : null}
          <div className="grid-box">
            <table className="grid">
              <thead><tr>{["Tarih", "Müvekkil", "Açıklama", "Net", "Durum", ""].map((b, i) => <th key={i}><div className="th">{b}</div></th>)}</tr></thead>
              <tbody>
                {defter && defter.satirlar.length > 0 ? defter.satirlar.map((s) => (
                  <tr key={s.kayitNo} style={s.silindi ? { textDecoration: "line-through" } : undefined}>
                    <td className="num">{trGun(s.tarih)}</td>
                    <td>{s.muvekkil}</td>
                    <td>{s.aciklama}</td>
                    <td className="num">{para(s.net)}</td>
                    <td>{s.silindi ? "Silindi" : s.durum}</td>
                    <td>{s.silindi ? null : <button type="button" className="btn ghost" onClick={() => setAcik({ tur: "tahsilatSil", no: s.kayitNo })}>Sil</button>}</td>
                  </tr>
                )) : <tr><td colSpan={6}><div className="empty"><h3>Defterde tahsilat yok</h3></div></td></tr>}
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
      ) : masrafGorunum === "bakiye" && bakiye ? (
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
            <thead><tr>{["Kayıt", "Tarih", "Müvekkil", "Nevi", "Açıklama", "Gelir", "Gider", ""].map((b, i) => <th key={i}><div className="th">{b}</div></th>)}</tr></thead>
            <tbody>
              {masrafListe && masrafListe.satirlar.length > 0 ? masrafListe.satirlar.map((s) => (
                <tr key={s.kayitNo} style={s.silindi ? { textDecoration: "line-through" } : undefined}>
                  <td className="num">{s.kayitNo}</td>
                  <td className="num">{trGun(s.tarih)}</td>
                  <td>{s.muvekkil}</td>
                  <td>{s.nevi}</td>
                  <td>{s.aciklama}</td>
                  <td className="num">{para(s.gelir)}</td>
                  <td className="num">{para(s.gider)}</td>
                  <td>{s.silindi ? null : <button type="button" className="btn ghost" onClick={() => setAcik({ tur: "masrafSil", no: s.kayitNo })}>Sil</button>}</td>
                </tr>
              )) : <tr><td colSpan={8}><div className="empty"><h3>Defterde satır yok</h3></div></td></tr>}
            </tbody>
          </table>
        </div>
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
