import { Children, type CSSProperties, type ReactNode } from "react";
import type { Para } from "../../../alan/mali/tip";
import { Cubuklar, RakamKarti, RakamKutusu } from "../../ds";
import { ayAdi, ayKisa, kurusMetni, paraMetni } from "./maliDurum";
import type { YilAyi } from "./yilGrafik";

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

/**
 * The year so far by month (2.22, back to the 2.20 bars of `Cubuklar`): January to this month, one green bar of tahsilat per month
 * and last year's same month as a grey bar beside it. No amount is printed on a bar; the amount of the month and of last year
 * show in a small tip while the bar is pointed at or focused. Clicking, tapping or pressing Enter on a month selects it (`secili`;
 * the same month again clears it) and the page lists that month's entries under the card. Masraf has its own tab.
 */
export function YilCubuklari({ aylar, secili, onSec, yil }: { aylar: readonly YilAyi[]; secili: string | null; onSec: (ay: string | null) => void; yil: string }) {
  if (aylar.length === 0) return null;
  const onceYil = String(Number(yil) - 1);
  const toplam = aylar.reduce((t, a) => t + a.tahsilat, 0);
  return (
    <div className="mali-ay">
      <Cubuklar
        ad="Aylara göre tahsilat"
        ozet={`${aylar.length} ay, toplam ${kurusMetni(toplam)}. Her ayın net tahsilatı, yanında bir yıl önceki aynı ay; bir çubuğa basınca o ayın kayıtları açılır, aynı çubuğa yeniden basınca kapanır.`}
        yon="dikey"
        buAdi={yil}
        oncekiAdi={onceYil}
        hepsi
        secili={secili}
        veri={aylar.map((a) => ({ id: a.ay, etiket: ayKisa(a.ay).split(" ")[0] ?? "", ad: ayAdi(a.ay), deger: a.tahsilat, metin: kurusMetni(a.tahsilat), onceki: { deger: a.onceki ?? 0, metin: a.onceki === null ? "—" : kurusMetni(a.onceki) } }))}
        onSec={(ay) => onSec(ay === secili ? null : ay)}
      />
    </div>
  );
}
