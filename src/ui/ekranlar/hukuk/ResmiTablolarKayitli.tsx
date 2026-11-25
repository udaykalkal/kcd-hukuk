import { useMemo, useState, type FormEvent } from "react";
import { resmiTabloGorunumu, type TabloGorunumu } from "../../../servis/resmiGirdi";
import { bugun } from "../../../cekirdek/tarih";
import { Bolum, Kapsul, Pencere } from "../../ds";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { GuncelOranlar } from "./GuncelOranlar";
import { yenilemeNotu } from "./yenilemeNotu";
import { tabloSatirlari } from "./tabloSatiri";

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
        <label className="small" htmlFor="rt-b">{parametre && tablo.tanim.degerler?.find((v) => v.ad === a)?.tur === "tl" ? "Tutar (TL)" : tablo.tanim.birim === "endeks" ? "Endeks" : "Oran (%)"}</label>
        <input id="rt-b" className="input" inputMode="decimal" value={b} onChange={(e) => setB(e.target.value)} />
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={komut.calisiyor}>Kaydet</button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}

/** The office's own reference values, kept in the connection file with who changed what and when (K-185, Q-26). One line per table. */
export function ResmiTablolarKayitli({ simdi = new Date() }: { simdi?: Date }) {
  const o = useOturum();
  const komut = useKomut();
  const yonetici = useYonetici();
  const g = useMemo(() => (o.magaza ? resmiTabloGorunumu(o.magaza) : null), [o.magaza]);
  const [acik, setAcik] = useState<Acik>(null);
  const [gecmis, setGecmis] = useState<string | null>(null);
  const [satirAcik, setSatirAcik] = useState<string | null>(null);
  if (!g) return null;
  const secili = acik ? g.find((t) => t.tanim.ad === acik.ad) : undefined;
  const satirlar = tabloSatirlari(g, bugun(simdi));
  // the price indices are a help for the calculators, not a table a calculation waits for
  const eksik = satirlar.filter((s) => !s.var && g.find((t) => t.tanim.ad === s.ad)?.tanim.birim !== "endeks").length;
  return (
    <Bolum baslik="Resmî tablolar" eylemler={eksik > 0 ? <Kapsul ton="kum">{eksik} tablo girilmedi</Kapsul> : undefined}>
      {yonetici && o.kimlikli ? <GuncelOranlar gorunum={g} /> : null}
      <div className="hk-son">
        <p className="small muted">Değerleri ofis girer; örnek tarife yoktur. Girilmeyen tabloya bağlı hesap sonuç vermez.</p>
        <div className="hk-tablo-liste">
          {satirlar.map((s) => {
            const t = g.find((x) => x.tanim.ad === s.ad);
            if (!t) return null;
            const not = yenilemeNotu(t, bugun(simdi));
            return (
              <div key={s.ad} className="hk-trow" role="group" aria-label={s.baslik}>
                <strong className="hk-tad">{s.baslik}</strong>
                <div className="hk-tdeger">
                  {s.var ? (
                    s.salt ? <span className="small muted">{s.deger}</span> : (
                      <>
                        <span className="hk-tfig">{s.parcalar.map((p, i) => <span key={`${p.ad}-${i}`}>{p.ad ? <span className="small muted">{p.ad} </span> : null}<span className="num">{p.b}</span>{i < s.parcalar.length - 1 ? <span className="muted"> · </span> : null}</span>)}</span>
                        <span className={`small ${s.isaretsiz ? "hk-uyari" : "muted"}`}>{s.tarih}</span>
                        {not ? <span className="small muted">{not}</span> : null}
                      </>
                    )
                  ) : <span className="chip warn">Girilmedi</span>}
                </div>
                {t.tanim.salt ? null : (
                  <div className="hk-teylem">
                    <button type="button" className="btn ghost sm" onClick={() => setAcik({ tur: "ekle", ad: t.tanim.ad })}>Satır ekle</button>
                    <button type="button" className="btn ghost sm" disabled={t.satirlar.length === 0} aria-expanded={satirAcik === t.tanim.ad} onClick={() => setSatirAcik(satirAcik === t.tanim.ad ? null : t.tanim.ad)}>Satırlar</button>
                    <button type="button" className="btn ghost sm" disabled={t.satirlar.length === 0 || komut.calisiyor} onClick={() => void komut.calistir("resmiTabloGuncelIsaretle", { tablo: t.tanim.ad })}>Güncel olarak işaretle</button>
                    <button type="button" className="btn ghost sm" disabled={t.gecmis.length === 0} onClick={() => setGecmis(gecmis === t.tanim.ad ? null : t.tanim.ad)}>Geçmiş</button>
                  </div>
                )}
                {t.bozuk ? <p className="small hk-tdetay" role="alert">Kayıtlı değer okunamadı; yeni bir satır eklenirse yerine yazılır.</p> : null}
                {satirAcik === t.tanim.ad ? (
                  <div className="hk-tdetay">
                    {t.satirlar.map((r) => (
                      <div key={r.a} className="btn-row">
                        <span>{r.goster}</span>
                        <span className="num">{r.b}</span>
                        <button type="button" className="btn ghost sm" onClick={() => setAcik({ tur: "duzelt", ad: t.tanim.ad, a: r.a, b: r.b })}>Düzelt</button>
                      </div>
                    ))}
                  </div>
                ) : null}
                {gecmis === t.tanim.ad ? <ul className="small hk-tdetay">{t.gecmis.map((h, i) => <li key={i}>{h.z} · {h.kim} · {h.ne}</li>)}</ul> : null}
              </div>
            );
          })}
        </div>
      </div>
      {acik && secili ? <SatirFormu tablo={secili} acik={acik} onKapat={() => setAcik(null)} /> : null}
    </Bolum>
  );
}
