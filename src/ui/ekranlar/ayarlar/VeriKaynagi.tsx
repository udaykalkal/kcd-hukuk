import { useEffect, useRef, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { baglantiDurumu } from "../../../oturum/durum";
import type { Magaza } from "../../../oturum/baglan";
import { AyarKarti, AyarSatiri } from "../../ds";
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

/**
 * The top of Ayarlar › Veri ve bakım: one status sentence built from the data and "Yeniden oku"; a part that could not be
 * read is named with its own "Yeniden dene". No last-write time and no record counts (2.21).
 */
export function VeriDurumu(_: { /** Kept for the page's call; the database's own counts are no longer shown (2.21). */ yedek?: unknown } = {}) {
  const o = useOturum();
  const rapor = useSorgu(DURUM);
  const m = o.magaza;
  const gecen = useOkunduZamani(m);
  const sorun = m ? rapor.toplam.sorun + m.basarisiz.length : 0;
  const cumle = veriCumlesi({ asama: o.asama, bagli: m !== null, sorun, gecen: gecen === null ? null : Date.now() - gecen });
  const okunuyor = o.asama === "okunuyor";
  const okunamayan = m ? Object.values(m.dosyalar).filter((d) => d.hata !== null) : [];
  const yeniden = () => void o.islem.baglan();
  return (
    <AyarKarti baslik="Kayıtlar" etiket="Kayıtların durumu">
      <AyarSatiri
        ikon="check"
        ton={m && sorun === 0 ? "green" : m ? "orange" : "grey"}
        baslik="Kayıtlar"
        alt={<span role="status" className="veri-cumle">{cumle}</span>}
        sag={<button type="button" className={m ? "btn" : "btn tint"} disabled={okunuyor} onClick={yeniden}>{m ? "Yeniden oku" : "Bağlan"}</button>}
      />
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
    </AyarKarti>
  );
}
