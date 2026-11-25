import { useMemo, useState, type ReactNode } from "react";
import { ayaGore, maliOzet } from "../../../alan/mali/sorgular";
import type { MaliGirdi, MaliSecenek, Para } from "../../../alan/mali/tip";
import { Cubuklar, Kart, Rakam } from "../../ds";
import { ayKisa, kurusMetni, lira, olumsuzMu, paraMetni } from "./maliDurum";

/** One figure of a dashboard: a button that opens the rows behind it. Zero reads "—", a negative amount takes the danger tone. */
export function Sayi({ ad, deger, acik, alt }: { ad: string; deger: Para | number; acik: () => void; alt?: { metin: string; ac: () => void } }) {
  const metin = typeof deger === "number" ? kurusMetni(deger) : paraMetni(deger);
  const kart = (
    <button type="button" className={`mali-kart${olumsuzMu(deger) ? " mali-eksi" : ""}`} aria-label={`${ad}: ${metin}. Satırları aç`} onClick={acik}>
      <Rakam sayi={metin} ad={ad} />
    </button>
  );
  if (!alt) return kart;
  return (
    <div className="mali-kart-kut">
      {kart}
      <button type="button" className="mali-oto-satir" onClick={alt.ac}>{alt.metin}</button>
    </div>
  );
}

export function Grup({ baslik, children }: { baslik: string; children: ReactNode }) {
  return (
    <section className="mali-grup" aria-label={baslik}>
      <h3 className="card-t">{baslik}</h3>
      <div className="ayar-rakamlar mali-rakamlar">{children}</div>
    </section>
  );
}

const ANAHTAR = "kcd2:mali:ozetGizli";
const gizliOku = (): boolean => {
  try {
    return localStorage.getItem(ANAHTAR) === "1";
  } catch {
    return false;
  }
};

/** The dashboard strip of a tab: it can be folded ("Özeti gizle"), and the choice is kept on this device. */
export function PanoKutusu({ children }: { children: ReactNode }) {
  const [gizli, setGizli] = useState(gizliOku);
  const degistir = () => {
    const y = !gizli;
    setGizli(y);
    try {
      localStorage.setItem(ANAHTAR, y ? "1" : "0");
    } catch { /* a closed store only forgets the choice */ }
  };
  return (
    <section className="mali-pano-kutu" aria-label="Özet">
      <div className="mali-pano-ust">
        <button type="button" className="btn ghost sm" aria-expanded={!gizli} onClick={degistir}>{gizli ? "Özeti göster" : "Özeti gizle"}</button>
      </div>
      {gizli ? null : <div className="mali-ozet">{children}</div>}
    </section>
  );
}

/** The chart of tahsilat by month with last year beside it; a bar opens the rows of that month. */
export function AylikTahsilat({ girdi, secenek, onSec }: { girdi: MaliGirdi; secenek: MaliSecenek; onSec: (ay: string) => void }) {
  const aylar = useMemo(() => ayaGore(girdi, secenek), [girdi, secenek]);
  const net = useMemo(() => maliOzet(girdi, secenek).tahsilat.net, [girdi, secenek]);
  const yabanci = Object.entries(net).filter(([k]) => k !== "TRY");
  return (
    <Kart baslik="Aylara göre tahsilat" aciklama="Her ayın net tahsilatı, yanında bir yıl öncesi. Bir çubuğa basınca o ayın kayıtları açılır." etiket="Aylara göre tahsilat">
      <Cubuklar
        ad="Aylara göre tahsilat"
        ozet={`${aylar.aylar.length} ay, toplam ${paraMetni({ TRY: lira(net) })}`}
        yon="dikey"
        oncekiAdi="Bir yıl önce"
        veri={aylar.aylar.map((a) => ({ id: a.ay, etiket: ayKisa(a.ay), deger: lira(a.tahsilat), metin: paraMetni(a.tahsilat), onceki: { deger: lira(a.onceki.tahsilat), metin: paraMetni(a.onceki.tahsilat) } }))}
        onSec={onSec}
      />
      {yabanci.length > 0 ? <p className="small muted">Grafik yalnız lirayı gösterir; ayrıca {paraMetni(Object.fromEntries(yabanci))} tahsil edilmiş.</p> : null}
    </Kart>
  );
}
