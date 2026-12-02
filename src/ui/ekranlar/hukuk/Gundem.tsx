import { useState } from "react";
import { arabuluculukSatirlari, davaSatirlari, icraSatirlari, sorusturmaSatirlari, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { gundemIlgili, type GundemDosya } from "../../../alan/hukuk/sorgular";
import { Bolum, Kapsul, ListeKarti, ListeSatiri } from "../../ds";
import { maddeBaglantisi, type GazeteMadde } from "../../../servis/gazete";
import { gazeteGrupla } from "../bugun/gazeteGruplari";
import { GUNDEM_BOS, useGundem14 } from "./gundem14";
import { Ikon } from "../../app/Ikon";

function gunYaz(iso: string): string {
  const [yil, ay, gun] = iso.split("-");
  if (!yil || !ay || !gun) return iso;
  return `${gun}.${ay}.${yil}`;
}

function acikDosyalar(okuma: OfisIzgara | null): GundemDosya[] {
  if (!okuma) return [];
  const emekli = okuma.emekli;
  const satir = (tur: string, liste: Record<string, string>[]): GundemDosya[] =>
    liste.map((s) => ({ kayitNo: s.kayit ?? "", konu: s.konu ?? s.konuMetni ?? "", tur, durum: s.durum ?? "" }));
  return [
    ...satir("dava", davaSatirlari(okuma.davalar, emekli)),
    ...satir("icra", icraSatirlari(okuma.icra, emekli)),
    ...satir("sorusturma", sorusturmaSatirlari(okuma.sorusturma, emekli)),
    ...satir("arabuluculuk", arabuluculukSatirlari(okuma.arabuluculuk, emekli)),
  ];
}

/**
 * One title of the day. The badge and the line of files stand only where a real match was found (`gundemIlgili`: general words
 * never count, at most three files); a title the office might care about only by its area is ordered first, but wears no badge.
 */
export function GundemSatiri({ m, ilgili }: { m: GazeteMadde; ilgili: readonly string[] }) {
  const adres = maddeBaglantisi(m);
  return (
    <ListeSatiri
      ton={ilgili.length > 0 ? "gul" : "tas"}
      sinif="ls-serit-yok"
      baslik={adres ? <>{m.baslik} <span className="bg-dis" title="Resmî Gazete'de yeni sekmede açılır"><Ikon ad="disBaglanti" sm /></span></> : m.baslik}
      {...(adres ? { href: adres, yeniSekme: true, izsiz: true, etiket: `${m.baslik} (yeni sekmede açılır)` } : {})}
      alt={m.bolum}
      sag={ilgili.length > 0 ? <Kapsul ton="gul">İlgili olabilir</Kapsul> : <Kapsul ton="tas">{m.tur}</Kapsul>}
      ek={ilgili.length > 0 ? <p className="small">İlgili olabilecek dosyalar: {ilgili.slice(0, 3).map((no, i) => <span key={no}>{i > 0 ? ", " : ""}<a href={`#dosyalar?k=${encodeURIComponent(no)}`}>{no}</a></span>)}</p> : undefined}
    />
  );
}

/** A run of decisions of one court on one day: one line that opens on a press. */
function GundemGrubu({ ad, maddeler, dosyalar }: { ad: string; maddeler: GazeteMadde[]; dosyalar: readonly GundemDosya[] }) {
  const [acik, setAcik] = useState(false);
  return (
    <>
      <ListeSatiri ton="tas" sinif="ls-serit-yok" baslik={`${ad} · ${maddeler.length} karar`} sag={<Ikon ad={acik ? "chevD" : "chevR"} sm />} etiket={`${ad} kararları ${acik ? "gizle" : "göster"}`} onClick={() => setAcik(!acik)} />
      {acik ? maddeler.map((m) => <GundemSatiri key={m.id} m={m} ilgili={gundemIlgili({ konular: m.konular }, dosyalar)} />) : null}
    </>
  );
}

/** Hukuk › Gündem (20-UB-09): the titles of today and the last two weeks that concern a law office, newest day first, each day with its date. */
export function Gundem({ okuma, simdi }: { okuma: OfisIzgara | null; simdi: Date }) {
  const g = useGundem14(simdi);
  const dosyalar = acikDosyalar(okuma);
  return (
    <Bolum baslik="Gündem" eylemler={<button type="button" className="btn ghost sm" onClick={g.yenile} disabled={g.faz === "okunuyor"}>Yenile</button>}>
      <>
        {g.faz === "okunuyor" && g.gunler.length === 0 ? <p>Resmî Gazete okunuyor.</p> : null}
        {g.faz === "hata" ? <p className="err" role="status">{g.metin}</p> : null}
        {g.faz === "hazir" && g.gunler.length === 0 ? <p>{GUNDEM_BOS}</p> : null}
        {g.gunler.map((d) => (
          <ListeKarti key={d.gun} baslik={gunYaz(d.gun)} etiket={`Resmî Gazete ${gunYaz(d.gun)}`}>
            {gazeteGrupla(d.maddeler).map((o) => o.tur === "madde"
              ? <GundemSatiri key={o.madde.id} m={o.madde} ilgili={gundemIlgili({ konular: o.madde.konular }, dosyalar)} />
              : <GundemGrubu key={`g-${o.kimlik}`} ad={o.ad} maddeler={o.maddeler} dosyalar={dosyalar} />)}
          </ListeKarti>
        ))}
      </>
    </Bolum>
  );
}
