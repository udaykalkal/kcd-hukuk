import { Children, useMemo, type CSSProperties, type ReactNode } from "react";
import { ayaGore, maliOzet } from "../../../alan/mali/sorgular";
import type { MaliGirdi, MaliSecenek, Para } from "../../../alan/mali/tip";
import { Cubuklar, Kart, RakamKarti, RakamKutusu } from "../../ds";
import { ayKisa, kurusMetni, lira, paraMetni } from "./maliDurum";

/** One figure of a dashboard: a grey tile that opens the rows behind it. Zero reads "—", only an owed balance (`borc`) takes the danger tone. */
export function Sayi({ ad, deger, acik, alt, borc }: { ad: string; deger: Para | number; acik: () => void; alt?: { metin: string; ac: () => void }; borc?: boolean }) {
  const metin = typeof deger === "number" ? kurusMetni(deger) : paraMetni(deger);
  // amounts in two currencies may take two lines, but an amount is never parted from its currency
  const parcalar = metin.split(" · ").flatMap((p, i) => [...(i ? [" · "] : []), <span key={i} className="mali-para">{p}</span>]);
  const kutu = <RakamKutusu ad={ad} deger={parcalar} ton={borc ? "bad" : undefined} baslik="Kayıtları aç" onClick={acik} />;
  if (!alt) return kutu;
  return (
    <div className="mali-kart-kut">
      {kutu}
      <button type="button" className="btn link mali-oto-satir" onClick={alt.ac}>{alt.metin}</button>
    </div>
  );
}

export function Grup({ baslik, children }: { baslik: string; children: ReactNode }) {
  // in a row of groups each takes room by how many figures it holds, so a one-figure card is not a wide empty panel
  const adet = Children.toArray(children).length;
  return (
    <div className="mali-grup" style={{ flexGrow: Math.max(1, adet), "--adet": Math.max(1, adet), "--iki": Math.min(2, Math.max(1, adet)), "--dar": adet >= 4 ? 2 : Math.max(1, adet) } as CSSProperties}>
      <RakamKarti baslik={baslik} etiket={baslik}>
        {children}
      </RakamKarti>
    </div>
  );
}

/** One card of the Gelir and Masraf tabs: what it measures, the figure, and a line under it. With `acik` the whole tile opens the rows behind it. */
export interface PanoKartiTanimi {
  id: string;
  ad: string;
  deger: string;
  alt?: string;
  acik?: () => void;
}

/** The figures of a dashboard as the grey tiles of one card; a tile with nothing to say is never in the list. */
export function PanoKartlari({ etiket, kartlar }: { etiket: string; kartlar: readonly PanoKartiTanimi[] }) {
  if (kartlar.length === 0) return null;
  return (
    <RakamKarti etiket={etiket}>
      {kartlar.map((k) => (
        <RakamKutusu key={k.id} ad={k.ad} deger={k.deger} alt={k.alt} onClick={k.acik} baslik={k.acik ? "Kayıtları aç" : undefined} />
      ))}
    </RakamKarti>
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
