import { useEffect, useRef, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { baglantiDurumu } from "../../../oturum/durum";
import type { Magaza } from "../../../oturum/baglan";
import { anMetni } from "../../../cekirdek/tarih";
import type { YedekDurumu } from "../../../oturum/yedekTipleri";
import { ListeKarti, ListeSatiri, Pencere } from "../../ds";
import { useOturum, useSorgu } from "../../kancalar";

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
  if (a.sorun > 0) return `${okundu} · ${a.sorun} kayıtta gözden geçirilecek bilgi var`;
  return `${okundu} · her şey yerinde`;
}

/** The rows of each table of the database, one list card for each file. */
function SatirSayilari({ tablolar, onKapat }: { tablolar: YedekDurumu["tablolar"]; onKapat: () => void }) {
  const kitaplar = [...new Set(tablolar.map((t) => t.kitap))];
  return (
    <Pencere baslik="Kayıt sayıları" boyut="M" onKapat={onKapat}>
      <div className="ayar-pencere">
        {kitaplar.map((k) => (
          <ListeKarti key={k} baslik={k} etiket={k}>
            {tablolar.filter((t) => t.kitap === k).map((t) => <ListeSatiri key={t.ad} ton="tas" baslik={t.ad} sag={`${t.satir.toLocaleString("tr-TR")} satır`} />)}
          </ListeKarti>
        ))}
      </div>
    </Pencere>
  );
}

/**
 * The top of Ayarlar › Veri ve bakım: one status sentence built from the data and "Yeniden oku"; a part that could not be
 * read is named with its own "Yeniden dene". The yönetici also sees when the database was last written and the rows per table.
 */
export function VeriDurumu({ yedek }: { /** The database's own state, read for the yönetici only. */ yedek: YedekDurumu | null }) {
  const o = useOturum();
  const rapor = useSorgu(DURUM);
  const m = o.magaza;
  const gecen = useOkunduZamani(m);
  const [sayilar, setSayilar] = useState(false);
  const sorun = m ? rapor.toplam.sorun + m.basarisiz.length : 0;
  const cumle = veriCumlesi({ asama: o.asama, bagli: m !== null, sorun, gecen: gecen === null ? null : Date.now() - gecen });
  const okunuyor = o.asama === "okunuyor";
  const okunamayan = m ? Object.values(m.dosyalar).filter((d) => d.hata !== null) : [];
  const yeniden = () => void o.islem.baglan();
  return (
    <section className="card ayar-kart" aria-label="Kayıtların durumu">
      <h3 className="card-t">Kayıtlar</h3>
      <div className="ayar-durum-satir">
        <p role="status" className="veri-cumle">{cumle}</p>
        <button type="button" className={m ? "btn" : "btn primary"} disabled={okunuyor} onClick={yeniden}>{m ? "Yeniden oku" : "Bağlan"}</button>
      </div>
      {o.profil ? <p className="small muted ayar-durum-alt">Çalışan: <b>{o.profil.kisa}</b></p> : null}
      {okunamayan.length > 0 ? (
        <ul className="set-list">
          {okunamayan.slice(0, 5).map((d) => (
            <li key={d.rol} className="set-row">
              <span className="set-status">{hataMetni(d.hata ?? "baglanti_yok", { rol: d.rol })}</span>
              <button type="button" className="btn ghost sm" onClick={yeniden}>Yeniden dene</button>
            </li>
          ))}
        </ul>
      ) : null}
      {o.red && (o.asama === "ulasilamadi" || o.asama === "baglanti_hatali") ? <p role="alert" className="small bad">{hataMetni(o.red.kod, o.red.p)}</p> : null}
      {yedek?.sonYazma ? <p className="small ayar-durum-alt">Son kayıt: {anMetni(yedek.sonYazma)}</p> : null}
      {yedek && yedek.tablolar.length > 0 ? <div className="btn-row"><button type="button" className="btn ghost sm" onClick={() => setSayilar(true)}>Kayıt sayıları</button></div> : null}
      {sayilar && yedek ? <SatirSayilari tablolar={yedek.tablolar} onKapat={() => setSayilar(false)} /> : null}
    </section>
  );
}
