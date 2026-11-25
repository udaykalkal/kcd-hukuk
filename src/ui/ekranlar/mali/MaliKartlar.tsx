import { useMemo, type CSSProperties, type ReactNode } from "react";
import { ayaGore, maliOzet } from "../../../alan/mali/sorgular";
import type { MaliGirdi, MaliSecenek, Para } from "../../../alan/mali/tip";
import { Cubuklar, Kart, Rakam } from "../../ds";
import { ayKisa, kurusMetni, lira, olumsuzMu, paraMetni } from "./maliDurum";

/** One figure of a dashboard: a button that opens the rows behind it. Zero reads "—", a negative amount takes the danger tone. */
export function Sayi({ ad, deger, acik, alt }: { ad: string; deger: Para | number; acik: () => void; alt?: { metin: string; ac: () => void } }) {
  const metin = typeof deger === "number" ? kurusMetni(deger) : paraMetni(deger);
  const kart = (
    <button type="button" className={`mali-kart${olumsuzMu(deger) ? " mali-eksi" : ""}`} title="Satırları aç" onClick={acik}>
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

/** One card of the Gelir and Masraf tabs: what it measures, the figure, and a line under it. With `acik` the whole card opens the rows behind it. */
export interface PanoKartiTanimi {
  id: string;
  ad: string;
  deger: string;
  alt?: string;
  acik?: () => void;
}

/** The cards of a dashboard in one row of equal cards; a card with nothing to say is never in the list. */
export function PanoKartlari({ etiket, kartlar }: { etiket: string; kartlar: readonly PanoKartiTanimi[] }) {
  if (kartlar.length === 0) return null;
  return (
    <section className="mpk-sira" aria-label={etiket} style={{ "--n": kartlar.length } as CSSProperties}>
      {kartlar.map((k) => {
        const icerik = (
          <>
            <span className="mpk-ad">{k.ad}</span>
            <span className="mpk-deger">{k.deger}</span>
            {k.alt ? <span className="mpk-alt">{k.alt}</span> : null}
          </>
        );
        return k.acik ? (
          <button key={k.id} type="button" className="mpk mpk-acik" title="Satırları aç" onClick={k.acik}>{icerik}</button>
        ) : (
          <div key={k.id} className="mpk">{icerik}</div>
        );
      })}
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
