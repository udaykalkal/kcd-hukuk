import { useEffect, useRef, useState, type ReactNode } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { baglantiDurumu } from "../../../oturum/durum";
import type { Magaza } from "../../../oturum/baglan";
import { Kapsul } from "../../ds";
import { useOturum, useSorgu, useYonetici } from "../../kancalar";

/** How long ago a read was, in the words a lawyer would use. */
export function gecenSure(ms: number): string {
  const dk = Math.floor(ms / 60000);
  if (dk < 1) return "az önce";
  if (dk < 60) return `${dk} dakika önce`;
  const sa = Math.floor(dk / 60);
  return sa < 24 ? `${sa} saat önce` : `${Math.floor(sa / 24)} gün önce`;
}

const OKUNDU = new WeakMap<Magaza, number>();
const DURUM = (m: Parameters<typeof baglantiDurumu>[0]) => baglantiDurumu(m);

/**
 * When the records were last read, as far as this page saw it: a read that finishes while the page is open is stamped;
 * a read that was already there when the page opened has no known time (the session keeps none), and the sentence then
 * says nothing about time rather than guessing.
 */
function useOkunduZamani(m: Magaza | null): number | null {
  const ilk = useRef(m);
  const [, ciz] = useState(0);
  if (m && m !== ilk.current && !OKUNDU.has(m)) OKUNDU.set(m, Date.now());
  useEffect(() => {
    const t = setInterval(() => ciz((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);
  return m ? (OKUNDU.get(m) ?? null) : null;
}

/** The one sentence that says whether the records are fine, in plain words. */
export function veriCumlesi(a: { asama: string; bagli: boolean; sorun: number; gecen: number | null }): string {
  if (a.asama === "okunuyor") return "Kayıtlar okunuyor…";
  if (!a.bagli) return a.asama === "ulasilamadi" ? "Kayıtlara ulaşılamıyor · yeniden dene" : "Kayıtlara bağlı değil";
  const okundu = `Kayıtlar ${a.gecen === null ? "okundu" : `${gecenSure(a.gecen)} okundu`}`;
  // findings are corrections waiting for the yönetici, not faults: said as such, after the state of the records
  if (a.sorun > 0) return `${okundu} · ${a.sorun} kayıtta düzeltme önerisi`;
  return `${okundu} · her şey yerinde`;
}

/**
 * The top of Ayarlar › Veri: one status sentence built from the data and "Yeniden oku". Everything technical (files,
 * rows, findings, the table layout) is passed as `teknik` and sits behind a closed "Teknik ayrıntılar" that only a
 * yönetici sees.
 */
export function VeriDurumu({ teknik, tablolar }: { teknik: ReactNode; /** The kinds of record the program reads, shown as the state of each. */ tablolar: readonly string[] }) {
  const o = useOturum();
  const yonetici = useYonetici();
  const rapor = useSorgu(DURUM);
  const m = o.magaza;
  const gecen = useOkunduZamani(m);
  const [acik, setAcik] = useState(false);
  const sorun = m ? rapor.toplam.sorun + m.basarisiz.length : 0;
  const cumle = veriCumlesi({ asama: o.asama, bagli: m !== null, sorun, gecen: gecen === null ? null : Date.now() - gecen });
  const okunuyor = o.asama === "okunuyor";
  return (
    <>
      <section className="card ayar-kart" aria-label="Kayıtların durumu">
        <h3 className="card-t">Kayıtlar</h3>
        <div className="ayar-durum-satir">
          <p role="status" className="veri-cumle">
            {sorun > 0 && yonetici && !acik ? <>{cumle} · <button type="button" className="btn link" onClick={() => setAcik(true)}>gözden geçir</button></> : cumle}
          </p>
          <button type="button" className={m ? "btn" : "btn primary"} disabled={okunuyor} onClick={() => void o.islem.baglan()}>{m ? "Yeniden oku" : "Bağlan"}</button>
        </div>
        {o.profil ? <p className="small muted ayar-durum-alt">Çalışan: <b>{o.profil.kisa}</b></p> : null}
        <div className="ayar-durum-alt ayar-tablolar" role="group" aria-label="Okunan kayıtlar">
          <span className="small muted">Okunan kayıtlar</span>
          <span className="ayar-kapsullar">{tablolar.map((t) => <Kapsul key={t} ton={m ? "yaprak" : "tas"}>{t}</Kapsul>)}</span>
        </div>
        {o.asama === "ulasilamadi" && o.red ? <p role="alert" className="small bad">{hataMetni(o.red.kod, o.red.p)}</p> : null}
      </section>
      {yonetici ? (
        <div className="veri-teknik">
          <button type="button" className="btn ghost" aria-expanded={acik} onClick={() => setAcik(!acik)}>Teknik ayrıntılar</button>
          {acik ? teknik : null}
        </div>
      ) : null}
    </>
  );
}
