import { useMemo, useState, type FormEvent } from "react";
import { resmiTabloGorunumu, type TabloGorunumu } from "../../../servis/resmiGirdi";
import { Pencere } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";

type Acik = { tur: "ekle"; ad: string } | { tur: "duzelt"; ad: string; a: string; b: string } | null;

function SatirFormu({ tablo, acik, onKapat }: { tablo: TabloGorunumu; acik: NonNullable<Acik>; onKapat: () => void }) {
  const komut = useKomut();
  const duzelt = acik.tur === "duzelt";
  const parametre = tablo.tanim.tur === "parametre";
  const eski = duzelt ? tablo.satirlar.find((s) => s.a === acik.a) : undefined;
  const [a, setA] = useState(duzelt ? (eski?.goster ?? "") : parametre ? (tablo.tanim.degerler?.[0]?.ad ?? "") : "");
  const [b, setB] = useState(duzelt ? acik.b : "");
  async function gonder(e: FormEvent) {
    e.preventDefault();
    const y = duzelt ? await komut.calistir("resmiTabloSatirDuzelt", { tablo: tablo.tanim.ad, eskiA: acik.a, a, b }) : await komut.calistir("resmiTabloSatirEkle", { tablo: tablo.tanim.ad, a, b });
    if (y && y.yanit.durum !== "reddedildi") onKapat();
  }
  return (
    <Pencere baslik={`${tablo.tanim.baslik} · ${duzelt ? "düzelt" : "satır ekle"}`} onKapat={onKapat} disKapatir={false}>
      <form aria-label={`${tablo.tanim.baslik} · ${duzelt ? "düzelt" : "satır ekle"}`} onSubmit={(e) => void gonder(e)}>
        {parametre ? (
          <>
            <label className="small" htmlFor="rt-a">Değer</label>
            <select id="rt-a" className="select" value={a} disabled={duzelt} onChange={(e) => setA(e.target.value)}>
              {(tablo.tanim.degerler ?? []).map((v) => <option key={v.ad} value={v.ad}>{v.ad}</option>)}
            </select>
          </>
        ) : (
          <>
            <label className="small" htmlFor="rt-a">Yürürlük günü</label>
            <input id="rt-a" className="input" placeholder="01.01.2026" value={a} onChange={(e) => setA(e.target.value)} />
          </>
        )}
        <label className="small" htmlFor="rt-b">{parametre && tablo.tanim.degerler?.find((v) => v.ad === a)?.tur === "tl" ? "Tutar (TL)" : "Oran (%)"}</label>
        <input id="rt-b" className="input" inputMode="decimal" value={b} onChange={(e) => setB(e.target.value)} />
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={komut.calisiyor}>Kaydet</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}

/** The office's own reference values, kept in the connection file with who changed what and when (K-185, Q-26). */
export function ResmiTablolarKayitli() {
  const o = useOturum();
  const komut = useKomut();
  const g = useMemo(() => (o.magaza ? resmiTabloGorunumu(o.magaza) : null), [o.magaza]);
  const [acik, setAcik] = useState<Acik>(null);
  const [gecmis, setGecmis] = useState<string | null>(null);
  if (!g) return null;
  const secili = acik ? g.find((t) => t.tanim.ad === acik.ad) : undefined;
  return (
    <section className="card sh">
      <div className="card-h"><h3 className="card-t">Resmî tablolar</h3></div>
      <div className="card-b">
        <p className="small muted">Değerleri ofis girer; örnek tarife yoktur. Bir değer girilene kadar hesaplar "Önce resmî değerleri girin" der.</p>
        {g.map((t) => (
          <div key={t.tanim.ad} className="field" aria-label={t.tanim.baslik} role="group">
            <strong>{t.tanim.baslik}</strong> <span className="small muted">{t.tanim.salt ? "Programın kendi verisi" : t.durum}{t.son ? ` · ${t.son}` : ""}{t.elle ? ` · güncel: ${t.elle.z}` : ""}</span>
            {t.bozuk ? <p className="small" role="alert">Kayıtlı değer okunamadı; yeni bir satır eklenirse yerine yazılır.</p> : null}
            {t.satirlar.map((s) => (
              <div key={s.a} className="btn-row">
                <span>{s.goster}</span>
                <span className="num">{s.b}</span>
                {t.tanim.salt ? null : <button type="button" className="btn ghost sm" onClick={() => setAcik({ tur: "duzelt", ad: t.tanim.ad, a: s.a, b: s.b })}>Düzelt</button>}
              </div>
            ))}
            {t.tanim.salt ? null : (
              <div className="btn-row">
                <button type="button" className="btn ghost sm" onClick={() => setAcik({ tur: "ekle", ad: t.tanim.ad })}>Satır ekle</button>
                <button type="button" className="btn ghost sm" disabled={t.satirlar.length === 0 || komut.calisiyor} onClick={() => void komut.calistir("resmiTabloGuncelIsaretle", { tablo: t.tanim.ad })}>Güncel olarak işaretle</button>
                <button type="button" className="btn ghost sm" disabled={t.gecmis.length === 0} onClick={() => setGecmis(gecmis === t.tanim.ad ? null : t.tanim.ad)}>Geçmiş</button>
              </div>
            )}
            {gecmis === t.tanim.ad ? <ul className="small">{t.gecmis.map((h, i) => <li key={i}>{h.z} · {h.kim} · {h.ne}</li>)}</ul> : null}
          </div>
        ))}
      </div>
      {acik && secili ? <SatirFormu tablo={secili} acik={acik} onKapat={() => setAcik(null)} /> : null}
    </section>
  );
}
